# Ticket 004: CLI Entry Point

## Summary

Implement the command-line interface using Commander.js.

## Tasks

- [ ] Set up Commander with `scan` command
- [ ] Implement `--regions` option (comma-separated list)
- [ ] Implement `--services` option (filter checks)
- [ ] Implement `--output` option (output directory path)
- [ ] Implement `--format` option (json, markdown, both)
- [ ] Add coloured console output for progress/errors
- [ ] Write output files to specified directory
- [ ] Add `--help` documentation

## CLI Interface

```bash
# Basic usage
npx peregrine scan

# Full options
npx peregrine scan \
  --regions eu-west-1,eu-west-2 \
  --services api-gateway,lambda \
  --output ./reports \
  --format both

# Help
npx peregrine --help
npx peregrine scan --help
```

## Options

| Option | Short | Default | Description |
|--------|-------|---------|-------------|
| `--regions` | `-r` | All enabled | Comma-separated region list |
| `--services` | `-s` | All | Filter to specific services |
| `--output` | `-o` | `./edos-report` | Output directory |
| `--format` | `-f` | `both` | json, markdown, or both |

## Console Output

- Show scan progress (regions, services being scanned)
- Show finding count as discovered
- Show summary at end with coloured severity counts
- Show output file paths

## Files to Create

- `src/index.ts`

## Estimate

**2 hours**

## Dependencies on Other Tickets

- **001-project-setup** - Commander dependency
- **002-core-types** - Service type for validation
- **003-scanner-orchestrator** - Scanner to invoke

## Acceptance Criteria

- CLI parses all options correctly
- Invalid options show helpful error messages
- Output files are created in specified directory
- Exit code is 0 on success, non-zero on error
