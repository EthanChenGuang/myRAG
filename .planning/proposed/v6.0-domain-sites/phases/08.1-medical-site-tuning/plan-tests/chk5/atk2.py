from lib import *
from t02 import INV1, OPS
c = command("02", 1)
inv = lambda lines: {"02-inventory.md": lines, **OPS("02")}
P1 = swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_SYSTEM_PROMPT: You are a careful assistant. {{context}}")
scenario("S1","PASS","","truthful: RAG_SYSTEM_PROMPT value (has blanks), per action",c,files=inv(P1))
P2 = swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", 'deployment value RAG_STAGE_TIMEOUTS: {"embed": 800}')
scenario("S2","PASS","","truthful: JSON value with a blank",c,files=inv(P2))
P3 = swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_SIDECAR_SECRET: set")+["Deployment value RAG_SIDECAR_SECRET: s3cr3tvalue"]
scenario("S3","FAIL","","secret value under a case-variant key",c,files=inv(P3))
P4 = INV1+["- deployment value RAG_EVAL_SECRET: s3cr3tvalue"]
scenario("S4","FAIL","","secret value in a bullet",c,files=inv(P4))
P5 = swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_VOICE_TOKEN_SECRET_V2: abc")
scenario("S5","FAIL","","holds SECRET",c,files=inv(P5))
finish()
