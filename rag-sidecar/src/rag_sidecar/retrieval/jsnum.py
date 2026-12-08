"""JavaScript's Number.prototype.toFixed for the Python retrieval core (plan 08-22, D-23).

JavaScript rounds the exact binary value half away from zero (it picks the larger n on a tie, after taking the sign off); Python's
round() and fixed-point format specs round half to even, so `round(0.03125, 4)` and `f"{0.03125:.4f}"` give 0.0312 where JS gives
0.0313. No module in retrieval/ formats a score today (D-24 keeps match_reason in TS); this is the helper any future Python
formatting must use, and test_retrieval_rank.py fails on a round( call or a fixed-point format spec elsewhere under retrieval/.
"""

from __future__ import annotations

import math
from decimal import ROUND_HALF_UP, Context, Decimal, localcontext

_PRECISION = 200


def to_fixed(value: float, digits: int) -> str:
    """Number.prototype.toFixed(digits) on a JS number (ECMAScript 21.1.3.3)."""
    if not 0 <= digits <= 100:
        raise ValueError("digits must be between 0 and 100")
    if math.isnan(value):
        return "NaN"
    sign = "-" if value < 0 else ""
    magnitude = -value if value < 0 else value
    if magnitude >= 1e21:
        return sign + ("Infinity" if math.isinf(magnitude) else repr(magnitude))
    magnitude = abs(magnitude)  # maps -0.0 to 0.0
    with localcontext(Context(prec=_PRECISION)):
        quantized = Decimal(magnitude).quantize(Decimal(1).scaleb(-digits), rounding=ROUND_HALF_UP)
    return sign + format(quantized, "f")
