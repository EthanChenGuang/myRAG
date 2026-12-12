#!/usr/bin/env python3
"""Plan 11-15 step OS-15-1 driver (rules V-5 to V-7, V-16, G8-6, G8-9 of 11-GATES.md, gates commit a2252a33).

Commands `requests`, `providers`, `submit`, `collect`, each with `--stage draft|read`.

This run reads owner decision 23 (b) (2026-12-12): official entries only, no paid call (rule G8-9). The file therefore holds
no provider client, reads no key and sends nothing: every command refuses with exit 3. Under a later decision 23 (a) the
driver is written then, in the form the plan registers (key only through `resolve_anthropic_key`, Message Batches on the
direct Anthropic API, usage lines per response, pre-submission cap counter).
"""
import argparse, sys


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('command', choices=('requests', 'providers', 'submit', 'collect'))
    ap.add_argument('--stage', choices=('draft', 'read'), required=True)
    ap.parse_known_args()
    print('refused: owner decision 23 (b): plan 11-15 makes no paid call and builds no request (rule G8-9)', file=sys.stderr)
    sys.exit(3)


if __name__ == '__main__':
    main()
