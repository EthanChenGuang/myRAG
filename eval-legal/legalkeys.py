"""Key normalisation shared by select.py and finalize.py (D-35, rule G5-7)."""
import re
EU_TYPE = {'reg': 'R', 'reg_del': 'R', 'reg_impl': 'R', 'dir': 'L', 'decision': 'D'}
IT_TYPE = {'constitution': 'COSTITUZIONE', 'law': 'LEGGE', 'dlgs': 'DECRETO LEGISLATIVO', 'dl': 'DECRETO-LEGGE',
           'rd': 'REGIO DECRETO', 'decree': 'DECRETO DEL PRESIDENTE DELLA REPUBBLICA'}


def reserve_key(name):
    """An Akoma-Ntoso-style reserve name -> ('eu', celex) or ('it', (type, date, number)) or None."""
    p = name.strip('§').split('§')
    if len(p) < 7 or p[0] != 'akn': return None
    juris, kind, sub, _issuer, date, num = p[1], p[2], p[3], p[4], p[5], p[6]
    if juris == 'eu' and kind == 'act' and sub in EU_TYPE and num.isdigit():
        return ('eu', f'3{date[:4]}{EU_TYPE[sub]}{int(num):04d}')
    if juris == 'it' and kind == 'act' and sub in IT_TYPE:
        if sub == 'constitution': return ('it', ('COSTITUZIONE', date, ''))
        if num.isdigit(): return ('it', (IT_TYPE[sub], date, str(int(num))))
    return None


def base_celex(celex):
    """Consolidated '0YYYYTNNNN-yyyymmdd' or sector-3 CELEX -> sector-3 CELEX of the base act."""
    m = re.match(r'^[03](\d{4})([A-Z]{1,2})(\d{4})', celex)
    return f'3{m.group(1)}{m.group(2)}{m.group(3)}' if m else celex
