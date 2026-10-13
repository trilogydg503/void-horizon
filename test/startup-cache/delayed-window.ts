/** Native readiness negative control only; never staged into the browser package. */
import { app, BrowserWindow } from 'electron';
app.enableSandbox();
void app.whenReady().then(() => {
  console.log('FIXTURE_READY_WITHOUT_WINDOW');
  setTimeout(() => {
    const window = new BrowserWindow({ title: 'VOID HORIZON', show: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true } });
    console.log('FIXTURE_WINDOW_CREATED');
    window.on('closed', () => app.quit());
  }, 1500);
});
setTimeout(() => app.exit(1), 30000).unref();
