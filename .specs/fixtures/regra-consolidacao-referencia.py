"""Referência, em Python, da regra de consolidação da tarefa Q2 do guia
.specs/GUIA-IMPLEMENTACAO-UX-IA-2026-10-10.md (chave = cômodo + elemento + tipo de defeito).

Não é código do produto: serve para conferir que a versão Java dá o mesmo resultado.
Uso: python3 -I .specs/fixtures/regra-consolidacao-referencia.py .specs/fixtures/achados-vistoria-101.json
"""
import json, unicodedata, sys
def norm(t): return unicodedata.normalize("NFD", t or "").encode("ascii","ignore").decode().lower()
# Elementos específicos que a descrição pode citar mesmo com área genérica ("Parede" -> tomada).
ESPECIFICOS_NA_DESCRICAO = [("tomada","TOMADAS_INTERRUPTORES"),("interruptor","TOMADAS_INTERRUPTORES"),
    ("quadro eletrico","QUADRO_ELETRICO"),("quadro de distribuicao","QUADRO_ELETRICO"),("interfone","INTERFONE")]
# Ordem importa: "portao" antes de "porta"; "piso"/"rodape" antes de "rejunte".
ELEMENTOS = ESPECIFICOS_NA_DESCRICAO + [("portao","PORTAO"),("porta","PORTA"),("batente","PORTA"),("macaneta","PORTA"),
    ("fechadura","PORTA"),("janela","JANELA_ESQUADRIA"),("esquadria","JANELA_ESQUADRIA"),("vidro","JANELA_ESQUADRIA"),
    ("box","BOX_VEDACAO"),("ralo","RALO_CAIMENTO"),("vaso","LOUCAS_METAIS"),("torneira","LOUCAS_METAIS"),
    ("louca","LOUCAS_METAIS"),("registro","LOUCAS_METAIS"),("bancada","BANCADA_CUBA"),("cuba","BANCADA_CUBA"),
    ("pia","BANCADA_CUBA"),("tanque","TANQUE"),("guarda-corpo","GUARDA_CORPO"),("guarda corpo","GUARDA_CORPO"),
    ("teto","TETO_FORRO"),("forro","TETO_FORRO"),("piso","PISO_RODAPE"),("rodape","PISO_RODAPE"),
    ("rejunte","REJUNTE_REVESTIMENTO"),("revestimento","REJUNTE_REVESTIMENTO"),("azulejo","REJUNTE_REVESTIMENTO"),
    ("parede","PAREDES")]
DEFEITOS = [("LASCA_FURO_AMASSADO",["lasca","furo","buraco","amassad","quebrad","dano"]),
    ("TRINCA_FISSURA",["trinca","fissura","rachadura"]),
    ("UMIDADE_MOFO",["umidade","umido","umida","infiltra","mofo","bolor","eflorescen"]),
    ("RISCO_ARRANHAO",["risco","arranh","ranhura"]),
    ("DESALINHAMENTO_FOLGA",["desalinhad","desnivel","nivelad","torto","torta","folga","solto","solta","mal instalad","mal fixad"]),
    ("PECA_FALTANTE_OU_QUEBRADA",["faltando","ausente","sem espelho"]),
    ("FALHA_ACABAMENTO",["rolo","falha","bolha","descolad","desplacad","respingo"]),
    ("MANCHA",["mancha"]),
    ("SUJEIRA",["poeira","sujeira","residuo","entulho"])]
def elemento(area, desc):
    d = norm(desc)
    for chave, cod in ESPECIFICOS_NA_DESCRICAO:
        if chave in d: return cod
    for texto in (norm(area), d):
        for chave, cod in ELEMENTOS:
            if chave in texto: return cod
    return "OUTRO"
def defeito(desc):
    d = norm(desc)
    for cod, chaves in DEFEITOS:
        if any(c in d for c in chaves): return cod
    return "OUTRO"
dados = json.load(open(sys.argv[1], encoding="utf-8"))
grupos, limpeza, sozinhos = {}, {}, []
for a in dados["achados"]:
    el, de = elemento(a["area"], a["descricao"]), defeito(a["descricao"])
    if de == "SUJEIRA": limpeza.setdefault(el, []).append(a["ref"]); continue
    if el == "OUTRO" or de == "OUTRO": sozinhos.append([a["ref"]]); continue
    grupos.setdefault(f"{el}|{de}", []).append(a["ref"])
print(json.dumps({"apontamentos": grupos, "sozinhos": sozinhos, "limpeza": limpeza}, ensure_ascii=False, indent=1))
