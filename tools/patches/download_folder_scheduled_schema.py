"""Update the scheduled opt-in's persisted-schema assertion for the folder migration."""
from patchlib import apply

apply('download folder scheduled schema', [
    ('test/scheduled/run.ts', ").schema, 5);", ").schema, 6);"),
])
