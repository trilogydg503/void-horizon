import { parse as parseDomain } from 'tldts';
import { ENGINE_OPTIONS, POPUP_ENGINE_OPTIONS, SHIELD_ENV, type ParsedEngine } from './engine-options';
import { ElectronBlocker, Request } from './ghostery';
import { popupFilterText, popupRuleLabel } from './popup-filters';
import { boundProceduralRules, type ProceduralRules } from './procedural';
import { engineFilterText } from './regex-rules';
import { planScriptlets, scriptletsExcluded, type ParsedScript, type ScriptletPlan } from './scriptlets';
import { requestSource } from './source-context';

/** A filter list's text plus where it came from (shown in Shield diagnostics). */
export interface FilterListSource {
  readonly name: string;
  readonly text: string;
}

export type ShieldDecision =
  | { readonly action: 'allow' }
  | { readonly action: 'block'; readonly rule: string | undefined }
  | { readonly action: 'redirect'; readonly redirectURL: string; readonly rule: string | undefined };

/** DOM features reported by the cosmetic preload after first paint. */
export interface DomFeatures {
  readonly classes: readonly string[];
  readonly hrefs: readonly string[];
  readonly ids: readonly string[];
}

export interface CosmeticResult {
  readonly styles: string;
  /** Scriptlet bodies the engine produced but VOID HORIZON refused to run. */
  readonly droppedScripts: number;
}

/**
 * Horizon Shield's filter engine. Wraps Ghostery's engine and exposes only
 * decisions; it never registers Electron hooks itself (see `pipeline.ts`).
 */
export class HorizonShield {
  private constructor(
    private readonly engine: ElectronBlocker,
    readonly lists: readonly string[],
    /** BUG-141: the lists' `$popup` rules, rewritten (`popup-filters.ts`). Pop-up targets only. */
    private readonly popups: ElectronBlocker,
  ) {
    // BUG-143: `!#if` conditions are evaluated against an environment that is not serialized.
    const env = new Map(SHIELD_ENV);
    engine.updateEnv(env);
    popups.updateEnv(env);
  }

  static fromLists(sources: readonly FilterListSource[]): HorizonShield {
    const text = sources.map((source) => source.text).join('\n');
    // BUG-142/160: procedural rules in the form Ghostery parses, without regex rules it misreads (`regex-rules.ts`).
    const engine = ElectronBlocker.parse(engineFilterText(text), ENGINE_OPTIONS);
    const popups = ElectronBlocker.parse(popupFilterText(text).text, POPUP_ENGINE_OPTIONS);
    return new HorizonShield(engine, sources.map((source) => source.name), popups);
  }

  /** Engines parsed by the update worker with the same options (byte-identical). */
  static fromSerialized(parsed: ParsedEngine, lists: readonly string[]): HorizonShield {
    return new HorizonShield(ElectronBlocker.deserialize(parsed.main), [...lists], ElectronBlocker.deserialize(parsed.popups));
  }

  /** Network decision for one request. Top-level documents are never blocked by the engine. */
  decide(details: Electron.OnBeforeRequestListenerDetails): ShieldDecision {
    // Source = requesting document, not the referrer (BUG-008; see source-context.ts).
    const request = Request.fromRawDetails({
      _originalRequestDetails: details,
      requestId: `${details.id}`,
      tabId: details.webContentsId ?? 0,
      sourceUrl: requestSource(details),
      type: details.resourceType || 'other',
      url: details.url,
    });
    if (request.type === 'other') {
      request.guessTypeOfRequest();
    }
    if (request.isMainFrame()) {
      return { action: 'allow' };
    }
    const { match, redirect, filter } = this.engine.match(request);
    const rule = filter?.toString();
    if (redirect !== undefined) {
      // Electron refuses webRequest redirects to data: URLs (spike 'redirect-surrogate'), and no
      // named surrogates are bundled: the request fails like a block, so report it as one.
      return { action: 'block', rule };
    }
    return match ? { action: 'block', rule } : { action: 'allow' };
  }

  /**
   * BUG-141: may a pop-up or new tab open `url`? Judged by the lists' `$popup` rules against the
   * opener's top-level page, so `third-party` and `domain=` keep their list meaning. Web URLs only;
   * the caller applies the scheme policy first.
   */
  decidePopup(url: string, openerUrl: string): ShieldDecision {
    const request = Request.fromRawDetails({ url, sourceUrl: openerUrl, type: 'sub_frame' });
    const { match, redirect, filter } = this.popups.match(request);
    return match || redirect !== undefined ? { action: 'block', rule: popupRuleLabel(filter?.toString()) } : { action: 'allow' };
  }

  /** CSP injection for documents (engine `$csp` rules). */
  onHeadersReceived(
    details: Electron.OnHeadersReceivedListenerDetails,
    callback: (response: Electron.HeadersReceivedResponse) => void,
  ): void {
    this.engine.onHeadersReceived(details, callback);
  }

  /**
   * Element-hiding CSS for a top-level document. Scriptlets are deliberately
   * not executed: no scriptlet resources are loaded, and any script the engine
   * still returns is counted and dropped.
   */
  cosmeticsFor(url: string, dom: DomFeatures | undefined): CosmeticResult {
    const parsed = parseDomain(url);
    const firstRun = dom === undefined;
    const { active, styles, scripts } = this.engine.getCosmeticsFilters({
      url,
      hostname: parsed.hostname ?? '',
      domain: parsed.domain ?? '',
      classes: dom ? [...dom.classes] : undefined,
      hrefs: dom ? [...dom.hrefs] : undefined,
      ids: dom ? [...dom.ids] : undefined,
      getBaseRules: firstRun,
      getInjectionRules: firstRun,
      // BUG-142: procedural rules are all hostname rules; this adds their `[marker]` hiding CSS.
      // The procedural preload sets the markers (`proceduralRulesFor`).
      getExtendedRules: firstRun,
      getRulesFromHostname: firstRun,
      getRulesFromDOM: !firstRun,
    });
    if (!active) {
      return { styles: '', droppedScripts: 0 };
    }
    return { styles, droppedScripts: scripts.length };
  }

  /**
   * BUG-142: hide-only procedural rules for a top-level page, for the procedural preload to mark
   * matching elements. Their hiding CSS already comes with `cosmeticsFor`. Rules with an action
   * (`:remove()`, `:style()`, ...) are skipped (`procedural.ts`).
   */
  proceduralRulesFor(url: string): ProceduralRules {
    const parsed = parseDomain(url);
    const { active, extended } = this.engine.getCosmeticsFilters({
      url,
      hostname: parsed.hostname ?? '',
      domain: parsed.domain ?? '',
      getBaseRules: false,
      getInjectionRules: false,
      getExtendedRules: true,
      getRulesFromHostname: true,
      getRulesFromDOM: false,
    });
    return active ? boundProceduralRules(extended) : { rules: [], skipped: 0 };
  }

  /**
   * BUG-143: the fixed scriptlets this page's lists select (`site##+js(name, args)`), with their
   * `#@#+js` exceptions applied by the engine. Only names VOID HORIZON implements are kept
   * (`scriptlets.ts`); list text never becomes code.
   */
  scriptletsFor(url: string): ScriptletPlan {
    const parsed = parseDomain(url);
    if (scriptletsExcluded(parsed.hostname ?? '')) return { calls: [], unsupported: 0 };
    const { matches } = this.engine.matchCosmeticFilters({
      url,
      hostname: parsed.hostname ?? '',
      domain: parsed.domain ?? '',
      getRulesFromHostname: true,
      getRulesFromDOM: false,
      getInjectionRules: true,
      getExtendedRules: false,
    });
    const scripts: ParsedScript[] = [];
    for (const { filter, exception } of matches) {
      if (filter === undefined || exception !== undefined || !filter.isScriptInject()) continue;
      const script = filter.parseScript();
      if (script !== undefined) scripts.push(script);
    }
    return planScriptlets(scripts);
  }
}
