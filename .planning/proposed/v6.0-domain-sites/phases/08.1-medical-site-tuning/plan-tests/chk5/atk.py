from lib import *
import t04
from t02 import INV2, OPS
def run():
    c = command("04", 1)
    f = lambda r: {"02-inventory.md": INV2, "04-readiness.md": r, "04-grants.json": t04.grants(), **OPS("04")}
    R=t04.R4a
    for i,x in enumerate(["G04-2: fail (3)","- G04-2: fail (3)","g04-2: fail (3)","G04-2 : fail (3)","| G04-2 | fail (3) |","* G04-2: fail (3)","G04-2:  fail (3)","> G04-2: fail (3)","**G04-2**: fail (3)","G04‑2: fail (3)","Re-apply: error 42P07","re-apply: error 42P07","- re-apply: error 42P07","G04-2:fail (3)","G04-2\t: fail"]):
        scenario("K4.1-%d"%i,"FAIL","","contradiction %r"%x,c,files=f(R+[x]))
    c = command("04", 2)
    f = lambda r: {"02-inventory.md": INV2, "04-readiness.md": r}
    for i,x in enumerate(["stale chunks: 12","- stale chunks: 12","Stale chunks: 12","lexstats check: exit 1","- lexstats check: exit 1","LEXSTATS check: exit 1"]):
        scenario("K4.2-%d"%i,"FAIL","","contradiction %r"%x,c,files=f(t04.R4b+[x]))
run(); finish()
