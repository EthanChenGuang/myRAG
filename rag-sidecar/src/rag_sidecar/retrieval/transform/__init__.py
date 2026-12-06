"""Phase 8 stage 3 (PYR-03, D-19): the query transforms in Python behind the `QueryTransformer` contract.

TS computes the gate decision, the protected tokens and the glossary and terminology lines and sends them (D-34); the query LLM
is reached only through the `QueryLlm` seam, the shared fake in every test and comparison (D-29). Importing this package loads
nothing; each module is imported on its own.
"""
