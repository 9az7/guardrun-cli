# guardrun-cli

Guardrail rule runner for prompt bundles. It reads newline-delimited JSON
samples, applies an ini-style rule file, and reports regex or length
violations per sample.

```sh
node --experimental-strip-types src/cli.ts samples.jsonl --rules rules.ini
```

Each rule block declares `pattern`, `min_length`, `max_length`, `severity`
and `flags`. Errors fail the run; warnings appear with `--verbose`.

```sh
node --experimental-strip-types --test tests/
```
