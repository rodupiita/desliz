"""Valida un lote de Desliz (formato 4.1). Uso: python -I validar_lote.py <carpeta_lote>"""
import sys, os, re, glob, json
import yaml
import xml.etree.ElementTree as ET

TIPOS = {"texto","diagrama","audio","prediccion","ejemplo","problema","producir","ingles","item","lab"}
ESTRUCT = {"audio","prediccion","ejemplo","problema","producir","ingles","item","lab"}
CLASES = {"correcta","par_cruzado","concepto","signo","unidad","no_se"}
NIVELES = {"recordar","aplicar","deducir"}
SVG_PROHIBIDO = {"script","foreignObject","image","iframe","a","style","use"}
RE_BLOQUE = re.compile(r'^:::(\w+)\s*\{#([\w-]+)([^}]*)\}\s*$')

def palabras(md):
    t = re.sub(r'[*_`>#-]', ' ', md)
    return len([w for w in t.split() if re.search(r'\w', w)])

def leer_ventana(ruta):
    s = open(ruta, encoding='utf-8').read()
    m = re.match(r'^---\n(.*?)\n---\n(.*)$', s, re.S)
    if not m: raise ValueError("sin front matter")
    fm = yaml.safe_load(m.group(1)); cuerpo = m.group(2)
    bloques = []; actual = None
    for linea in cuerpo.split('\n'):
        mb = RE_BLOQUE.match(linea)
        if mb and actual is None:
            attrs = dict(re.findall(r'(\w+)=(?:"([^"]*)"|(\S+))', mb.group(3)) and
                         [(k, a or b) for k, a, b in re.findall(r'(\w+)=(?:"([^"]*)"|(\S+))', mb.group(3))])
            actual = {"tipo": mb.group(1), "id": mb.group(2), "attrs": attrs, "lineas": []}
        elif linea.strip() == ':::' and actual is not None:
            actual["cuerpo"] = '\n'.join(actual.pop("lineas")).strip('\n'); bloques.append(actual); actual = None
        elif actual is not None:
            actual["lineas"].append(linea)
        elif linea.strip():
            raise ValueError(f"texto fuera de bloque: {linea[:60]!r}")
    if actual is not None: raise ValueError(f"bloque sin cerrar: {actual['id']}")
    return fm, bloques

def validar_opciones(d, donde, errores):
    op, c, cl = d.get("opciones"), d.get("correcta"), d.get("clases")
    if not isinstance(op, list) or len(op) < 2: errores.append(f"{donde}: opciones inválidas"); return
    if not isinstance(c, int) or not 0 <= c < len(op): errores.append(f"{donde}: correcta fuera de rango")
    if cl is not None:
        if len(cl) != len(op): errores.append(f"{donde}: clases ≠ opciones")
        elif cl[c] != "correcta" or cl.count("correcta") != 1: errores.append(f"{donde}: clase 'correcta' mal puesta")
        elif not set(cl) <= CLASES: errores.append(f"{donde}: clase desconocida {set(cl)-CLASES}")
        if "no_se" in cl and cl[-1] != "no_se": errores.append(f"{donde}: 'no_se' debe ir al final")

def validar(carpeta):
    errores, avisos, resumen = [], [], []
    lote = yaml.safe_load(open(os.path.join(carpeta, "lote.yml"), encoding='utf-8'))
    archivos = sorted(glob.glob(os.path.join(carpeta, "ventanas", "*.md")))
    ids_vistos, items = set(), set()
    listadas = [v for f in lote.get("fases", []) for v in f["ventanas"]]
    for ruta in archivos:
        nombre = os.path.basename(ruta)
        try: fm, bloques = leer_ventana(ruta)
        except Exception as e: errores.append(f"{nombre}: {e}"); continue
        vid = fm.get("id")
        for k in ["id","curso","fase","orden","tipo","titulo","area","dificultad","tiempo_esperado_seg","objetivo","evaluacion"]:
            if k not in fm: errores.append(f"{nombre}: falta '{k}' en front matter")
        if vid in ids_vistos: errores.append(f"{nombre}: id repetido {vid}")
        ids_vistos.add(vid)
        if vid not in listadas: errores.append(f"{nombre}: {vid} no está en lote.yml")
        bids = [b["id"] for b in bloques]
        if len(bids) != len(set(bids)): errores.append(f"{nombre}: ids de bloque repetidos")
        info = {"id": vid, "bloques": len(bloques), "palabras_texto": []}
        for b in bloques:
            donde = f"{vid}#{b['id']}"
            if b["tipo"] not in TIPOS: errores.append(f"{donde}: tipo desconocido {b['tipo']}"); continue
            if b["tipo"] in ESTRUCT:
                try: d = yaml.safe_load(b["cuerpo"]) or {}
                except Exception as e: errores.append(f"{donde}: YAML inválido: {e}"); continue
                if b["tipo"] in ("prediccion","item"):
                    validar_opciones(d, donde, errores)
                    if d.get("nivel") not in NIVELES: errores.append(f"{donde}: nivel inválido")
                    if b["tipo"] == "prediccion" and d.get("momento") not in ("antes","despues"): errores.append(f"{donde}: momento inválido")
                if b["tipo"] == "ingles" and d.get("modo") == "elegir": validar_opciones(d, donde, errores)
                if b["tipo"] == "ingles" and d.get("modo") == "escribir" and not d.get("modelo"): errores.append(f"{donde}: falta modelo")
                if b["tipo"] == "problema":
                    for k in ("enunciado","solucion","autocalificar"):
                        if k not in d: errores.append(f"{donde}: falta {k}")
                if b["tipo"] == "lab":
                    src = os.path.join(carpeta, d.get("src",""))
                    if not os.path.isfile(src): errores.append(f"{donde}: no existe {d.get('src')}")
                if b["tipo"] == "ejemplo" and not d.get("pasos"): errores.append(f"{donde}: ejemplo sin pasos")
                if b["tipo"] == "audio":
                    if not d.get("transcripcion"): errores.append(f"{donde}: audio sin transcripción")
                    if d.get("src") and not os.path.isfile(os.path.join(carpeta, d["src"])): avisos.append(f"{donde}: falta {d['src']} (se usará la voz del iPhone)")
            elif b["tipo"] == "texto":
                n = palabras(b["cuerpo"]); info["palabras_texto"].append(n)
                if n > 200: errores.append(f"{donde}: {n} palabras (> 200)")
                elif n > 110: avisos.append(f"{donde}: bloque largo ({n} palabras)")
            elif b["tipo"] == "diagrama":
                try: raiz = ET.fromstring(b["cuerpo"])
                except Exception as e: errores.append(f"{donde}: SVG inválido: {e}"); continue
                etiquetas = {el.tag.split('}')[-1] for el in raiz.iter()}
                if etiquetas & SVG_PROHIBIDO: errores.append(f"{donde}: SVG con {etiquetas & SVG_PROHIBIDO}")
                for el in raiz.iter():
                    for a, v in el.attrib.items():
                        if a.startswith("on") or "href" in a or ("url(" in v and "url(#" not in v): errores.append(f"{donde}: atributo prohibido {a}")
                pasos = int(b["attrs"].get("pasos", 0))
                ids_p = sorted(el.attrib["id"] for el in raiz.iter() if re.fullmatch(r'p\d+', el.attrib.get("id","")))
                if pasos and ids_p != sorted(f"p{i}" for i in range(1, pasos+1)): errores.append(f"{donde}: pasos={pasos} pero grupos {ids_p}")
                if raiz.attrib.get("viewBox","").split()[2:3] != ["360"]: avisos.append(f"{donde}: ancho de viewBox distinto de 360")
        ev = fm.get("evaluacion", {})
        for k in ev.get("señales_clave", []):
            if k not in bids: errores.append(f"{vid}: señal clave {k} no existe")
        for it in ev.get("recall", []):
            donde = f"{vid}:{it.get('id')}"
            if it.get("id") in items: errores.append(f"{donde}: id de ítem repetido")
            items.add(it.get("id"))
            if it.get("fuente") not in bids: errores.append(f"{donde}: fuente {it.get('fuente')} no existe")
            if it.get("nivel") not in NIVELES: errores.append(f"{donde}: nivel inválido")
            if it.get("tipo") == "abierta":
                if not it.get("respuesta"): errores.append(f"{donde}: abierta sin respuesta")
            else: validar_opciones(it, donde, errores)
        resumen.append(info)
    for v in listadas:
        if v not in ids_vistos: errores.append(f"lote.yml lista {v} pero no hay archivo")
    return errores, avisos, resumen, items

if __name__ == "__main__":
    errores, avisos, resumen, items = validar(sys.argv[1])
    for r in resumen: print(f"{r['id']}: {r['bloques']} bloques, palabras por texto {r['palabras_texto']}")
    print(f"\nÍtems de repaso: {len(items)}")
    for a in avisos: print("AVISO ", a)
    for e in errores: print("ERROR ", e)
    print(f"\n{len(errores)} errores, {len(avisos)} avisos")
    sys.exit(1 if errores else 0)
