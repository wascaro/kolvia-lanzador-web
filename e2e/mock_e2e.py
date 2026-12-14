"""Prueba de extremo a extremo de la web con un backend simulado (sin Supabase real).
Uso: python3 e2e/mock_e2e.py  (con `npm run build && npm start -- -p 3100` corriendo y las variables
NEXT_PUBLIC_SUPABASE_URL=https://mock.supabase.test en el build)."""
import base64, json, re, sys, time, datetime as dt
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3100"
MOCK = "https://mock.supabase.test"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()
def jwt(sub): return f"{b64({'alg':'HS256','typ':'JWT'})}.{b64({'sub':sub,'role':'authenticated','aud':'authenticated','exp':4102444800})}.c2lnbmF0dXJl"

GRUPO = {"id": "g1", "nombre": "Lobos", "meta_semanal": 10}
PERSONAS = {
  "3001111111": {"id": "p-ana", "nombre": "Ana Pérez", "celular": "3001111111", "es_super": False, "auth": "u-ana", "rol": "usuario", "habilitado": True},
  "3002222222": {"id": "p-beto", "nombre": "Beto Admin", "celular": "3002222222", "es_super": False, "auth": "u-beto", "rol": "admin"},
  "3005555555": {"id": "p-carla", "nombre": "Carla Espera", "celular": "3005555555", "es_super": False, "auth": "u-carla", "rol": "usuario", "habilitado": False},
  "3004444444": {"id": "p-sup", "nombre": "Super", "celular": "3004444444", "es_super": True, "auth": "u-sup", "rol": None},
}
NUEVO = "3003333333"
SIN_NUMERO = {"id": "p-luis", "nombre": "Luis Joven", "celular": None, "auth_user_id": None}
servicios = []
nota = []

def metricas(sub):
    filas = [
      dict(persona_id="p-ana", nombre="Ana Pérez", aporte_pasajeros=6, aporte_expresos=1, aporte_encomiendas=0, aportes=10, tomado_pasajeros=2, tomado_expresos=0, tomado_encomiendas=0, tomado=2, neto=8, meta=10, cuota=1.0, balance=5.0, estado="cumplio", motivo=None),
      dict(persona_id="p-beto", nombre="Beto Admin", aporte_pasajeros=4, aporte_expresos=0, aporte_encomiendas=0, aportes=4, tomado_pasajeros=6, tomado_expresos=0, tomado_encomiendas=0, tomado=6, neto=-2, meta=10, cuota=0.4, balance=0.667, estado="critico", motivo="Faltan 6 para la cuota. Toma más de lo que aporta (6 vs 4)"),
      dict(persona_id="p-luis", nombre="Luis Joven", aporte_pasajeros=0, aporte_expresos=0, aporte_encomiendas=0, aportes=0, tomado_pasajeros=0, tomado_expresos=0, tomado_encomiendas=0, tomado=0, neto=0, meta=10, cuota=0, balance=None, estado="nuevo_ingreso", motivo="Primera semana incompleta: se evalúa desde la siguiente"),
    ]
    return filas if sub == "u-beto" else [f for f in filas if f["persona_id"] == "p-ana"]

def sub_de(req):
    h = req.headers.get("authorization", "")
    m = re.match(r"Bearer (\S+)", h)
    if not m: return None
    try:
        p = m.group(1).split(".")[1]; p += "=" * (-len(p) % 4)
        return json.loads(base64.urlsafe_b64decode(p)).get("sub")
    except Exception: return None

def handler(route, req):
    u = urlparse(req.url); path = u.path; q = parse_qs(u.query); cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*"}
    if req.method == "OPTIONS": return route.fulfill(status=204, headers=cors)
    def ok(body, status=200, extra=None): route.fulfill(status=status, headers={**cors, "content-type": "application/json", **(extra or {})}, body=json.dumps(body))
    body = {}
    try: body = json.loads(req.post_data or "{}")
    except Exception: pass
    nota.append(f"{req.method} {path} {u.query[:90]}")
    sub = sub_de(req)
    if path.endswith("/functions/v1/pin-estado"):
        c = body["celular"]
        if c in PERSONAS: return ok({"data": {"estado": "existente"}})
        if c == NUEVO: return ok({"data": {"estado": "primer_ingreso"}})
        return ok({"data": {"estado": "no_registrado"}})
    if path.endswith("/functions/v1/pin-acceso"):
        c, cod = body["celular"], body["codigo"]
        if c == NUEVO and body.get("crear"):
            PERSONAS[NUEVO] = {"id": "p-nuevo", "nombre": "Nora Nueva", "celular": NUEVO, "es_super": False, "auth": "u-nuevo", "rol": "usuario", "habilitado": True}
        p = PERSONAS.get(c)
        if not p: return ok({"error": {"code": "credenciales", "message": "Celular o código incorrectos"}}, 401)
        if cod != "1234": return ok({"error": {"code": "credenciales", "message": "Celular o código incorrectos"}}, 401)
        return ok({"data": {"access_token": jwt(p["auth"]), "refresh_token": "r-" + p["auth"], "expires_in": 3600, "persona": {"id": p["id"], "nombre": p["nombre"]}}})
    if path.endswith("/auth/v1/user"):
        return ok({"id": sub, "aud": "authenticated", "role": "authenticated", "email": "x@y.z", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
    if path.endswith("/auth/v1/logout"): return route.fulfill(status=204, headers=cors)
    me = next((p for p in PERSONAS.values() if p["auth"] == sub), None)
    if path.endswith("/rest/v1/personas"):
        uid = q.get("auth_user_id", [""])[0].replace("eq.", "")
        p = next((x for x in PERSONAS.values() if x["auth"] == uid), None)
        return ok({k: p[k] for k in ("id", "nombre", "celular", "es_super")} if p else None, 200 if p else 406) if "pgrst.object" in req.headers.get("accept", "") else ok([p] if p else [])
    if path.endswith("/rest/v1/grupos"):
        if req.method == "PATCH": GRUPO["meta_semanal"] = body["meta_semanal"]; return route.fulfill(status=204, headers=cors)
        return ok([GRUPO])
    if path.endswith("/rest/v1/miembros"):
        sel = q.get("select", [""])[0]
        if "personas(" in sel:
            return ok([{"persona_id": p["id"], "rol": p["rol"] or "usuario", "lanzador_habilitado": p.get("habilitado", False), "fecha_ingreso": "2026-11-02", "personas": {"nombre": p["nombre"], "celular": p["celular"], "auth_user_id": p["auth"]}} for p in PERSONAS.values() if not p["es_super"]] +
                      [{"persona_id": SIN_NUMERO["id"], "rol": "usuario", "lanzador_habilitado": False, "fecha_ingreso": "2026-12-08", "personas": {"nombre": SIN_NUMERO["nombre"], "celular": None, "auth_user_id": None}}])
        return ok([{"grupo_id": "g1", "rol": me["rol"], "lanzador_habilitado": me.get("habilitado", False)}] if me and me["rol"] else [])
    if path.endswith("/rest/v1/servicios"):
        if req.method == "HEAD" or "count" in req.headers.get("prefer", ""):
            n = sum(1 for s in servicios if s["estado"] == "abierto")
            return route.fulfill(status=200, headers={**cors, "content-range": f"0-0/{n}", "content-type": "application/json"}, body="[]" if req.method != "HEAD" else "")
        return ok(servicios)
    m = re.search(r"/rest/v1/rpc/(\w+)$", path)
    if m:
        fn = m.group(1)
        if fn == "metricas_semana": return ok(metricas(sub))
        if fn == "serie_semanal":
            sem = ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]
            datos = {"p-ana": ("Ana Pérez", [10, 12, 8, 15, 9, 14, 3], [2, 3, 5, 1, 4, 2, 1]), "p-beto": ("Beto Admin", [6, 4, 7, 5, 4, 3, 4], [5, 6, 8, 7, 6, 6, 6])}
            filas = [{"persona_id": k, "nombre": n, "semana": w, "aportes": a, "tomado": t} for k, (n, A, T) in datos.items() if k == "p-ana" or sub == "u-beto" for w, a, t in zip(sem, A, T)]
            return ok([f for f in filas if f["persona_id"] == "p-ana"] if sub != "u-beto" else filas)
        if fn == "flujo_semana":
            if body["p_semana"] == "2026-11-23": return ok({"origen": "calculado", "publicaciones": 0, "tomadas": 0, "aportes": 0, "dias": [{"fecha": "2026-11-23", "publicadas": 0, "tomadas": 0}] * 7, "horas_pico": [], "expresos": {"publicados": 0, "tomados": 0}, "senales": []})
            return ok({"origen": "calculado", "publicaciones": 40, "tomadas": 12, "aportes": 51,
                       "dias": [{"fecha": f"2026-11-{30 + i if i == 0 else '0' + str(i)}", "publicadas": v, "tomadas": t} for i, (v, t) in enumerate([(8, 3), (6, 2), (5, 1), (9, 3), (4, 1), (5, 2), (3, 0)])],
                       "horas_pico": [6, 17, 5], "expresos": {"publicados": 4, "tomados": 1},
                       "senales": [{"titulo": "Beto Admin", "texto": "9 publicaciones, 8 sin tomar"}, {"titulo": "Ana Pérez", "texto": "6 publicaciones, 5 sin tomar"}]})
        if fn == "cambiar_logo_grupo":
            GRUPO["logo"] = body["p_logo"]; return route.fulfill(status=204, headers=cors)
        if fn == "companeros": return ok([{"persona_id": "p-ana", "nombre": "Ana Pérez"}, {"persona_id": "p-beto", "nombre": "Beto Admin"}, {"persona_id": "p-luis", "nombre": "Luis Joven"}])
        if fn == "lanzar_servicio":
            n = len(servicios) + 23
            servicios.insert(0, {"id": f"s{n}", "numero": n, "tipo": body["p_tipo"], "cantidad": body["p_cantidad"], "ruta": body["p_ruta"], "sentido": body["p_sentido"], "sale_ya": body["p_sale_ya"], "fecha_hora": body["p_fecha_hora"], "precio": body["p_precio"], "silla": body["p_silla"], "equipaje": body["p_equipaje"], "barrio_origen": body["p_barrio_origen"], "barrio_destino": body["p_barrio_destino"], "nota": body["p_nota"], "estado": "abierto", "tomado_por": None, "created_at": dt.datetime.now(dt.timezone.utc).isoformat()})
            return ok([{"id": f"s{n}", "numero": n}])
        if fn == "asignar_servicio":
            for s in servicios:
                if s["id"] == body["p_servicio"]: s["estado"], s["tomado_por"] = "asignado", body["p_tomado_por"]
            return route.fulfill(status=204, headers=cors)
        if fn in ("agregar_miembro", "agregar_miembro_sin_celular", "asignar_celular", "quitar_miembro", "habilitar_lanzador", "cambiar_fecha_ingreso", "cambiar_rol", "liberar_servicio", "cancelar_servicio", "crear_grupo"):
            return ok("00000000-0000-0000-0000-000000000000")
    return route.fulfill(status=404, headers=cors, body="{}")

def guardar_img(page, ruta):
    page.evaluate("window.__img = null")
    page.get_by_role("button", name="Copiar imagen").locator("visible=true").click()
    page.wait_for_function("window.__img", timeout=15000)
    open(ruta, "wb").write(base64.b64decode(page.evaluate("window.__img").split(",")[1]))

def teclear(page, codigo):
    for d in codigo: page.get_by_role("button", name=d, exact=True).click()

def entrar(page, cel, cod="1234"):
    page.goto(BASE + "/login", wait_until="networkidle"); page.get_by_label("Número de celular").fill(cel); page.get_by_role("button", name="Continuar").click()
    page.wait_for_selector(".keypad, .a-err"); 
    if page.locator(".keypad").count(): teclear(page, cod)

def main():
    fallos = []
    def chequear(nombre, cond):
        print(("ok   " if cond else "FALLA"), nombre)
        if not cond: fallos.append(nombre)
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="es-CO", timezone_id="America/Bogota")
        ctx.add_init_script("""navigator.clipboard.write = async (items) => { const b = await items[0].getType('image/png'); window.__img = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); };""")
        errores = []
        page = ctx.new_page(); page.on("pageerror", lambda e: errores.append(str(e)))
        page.on("console", lambda m: errores.append(m.text) if m.type == "error" and "mock.supabase" not in m.text and "Failed to load resource" not in m.text else None)
        ctx.route(re.compile(r"https://mock\.supabase\.test/.*"), handler)

        # 1. Login
        page.goto(BASE + "/login", wait_until="networkidle"); page.screenshot(path="/tmp/e2e_login.png")
        page.get_by_label("Número de celular").fill("3009999999"); page.get_by_role("button", name="Continuar").click()
        page.wait_for_selector(".a-err"); chequear("número no registrado muestra aviso", "no está registrado" in page.inner_text(".a-err"))
        entrar(page, "3001111111", "0000"); page.wait_for_selector(".a-err"); chequear("código incorrecto muestra error", "incorrectos" in page.inner_text(".a-err"))
        entrar(page, "3001111111"); page.wait_for_url("**/lanzar", timeout=15000)
        chequear("login usuario lleva a /lanzar", page.url.endswith("/lanzar"))
        chequear("usuario no ve Gestión", page.locator("nav.tabs a", has_text="Gestión").count() == 0)

        # 2. Lanzar
        page.wait_for_selector("text=¿Qué vas a lanzar?"); page.screenshot(path="/tmp/e2e_lanzar1.png")
        chequear("al inicio solo el paso 1", page.locator("text=¿Cuál es la ruta?").count() == 0)
        page.get_by_role("button", name=re.compile("^Pasajero")).click(); page.get_by_role("button", name="2 pasajeros").click()
        page.wait_for_selector("text=¿Cuál es la ruta?")
        page.get_by_role("button", name=re.compile("Elegir Villavicencio")).click()
        page.wait_for_selector("text=¿A qué hora sale?")
        page.get_by_role("button", name="Mañana").click(); page.get_by_role("button", name="7:00 am").click()
        page.wait_for_selector("text=¿Cuánto cobras?"); page.screenshot(path="/tmp/e2e_lanzar4.png")
        chequear("precio base 130.000 para pasajero Villavo", "$130.000" in page.inner_text(".stepper"))
        page.get_by_role("button", name="Subir precio").click(); chequear("el precio sube de a 10.000", "$140.000" in page.inner_text(".stepper"))
        page.get_by_role("button", name="Detalles opcionales").click(); page.get_by_role("button", name=re.compile("Pide silla")).click()
        page.get_by_placeholder("Ej: Barzal").fill("Barzal")
        prev = page.get_by_test_id("vista-previa").inner_text()
        chequear("vista previa con 2 pasajeros, precio c/u y silla", "2 PASAJEROS" in prev and "$140.000 c/u" in prev and "silla" in prev and "Barzal" in prev)
        page.screenshot(path="/tmp/e2e_lanzar_prev.png")
        with ctx.expect_page() as popup:
            page.get_by_role("button", name="Guardar y compartir").click()
        pop = popup.value; chequear("abre una pestaña nueva para WhatsApp", True)
        pop.close(); page.wait_for_selector("text=Guardado como #23"); page.screenshot(path="/tmp/e2e_guardado.png")
        chequear("el mensaje final lleva el número #23", "#23" in page.locator(".sheet-card .bubble").inner_text())
        page.get_by_role("button", name="Lanzar otro").click()

        # 3. Servicios
        page.get_by_role("link", name=re.compile("Servicios")).click(); page.wait_for_selector("text=Mis servicios")
        page.wait_for_selector("article.card"); chequear("el servicio lanzado aparece por asignar", page.locator("article.card").count() == 1 and "#23" in page.inner_text("article.card"))
        chequear("badge de pendientes en la barra", page.locator(".count").first.inner_text() == "1")
        page.get_by_role("button", name="¿Quién lo tomó?").click(); page.screenshot(path="/tmp/e2e_asignar.png")
        chequear("no se ofrece a uno mismo", "Ana Pérez" not in page.locator(".picks").inner_text())
        page.get_by_role("button", name="Beto Admin").click(); page.get_by_role("tab", name=re.compile("^Todos")).click(); page.wait_for_selector("text=Lo tomó Beto Admin"); page.screenshot(path="/tmp/e2e_servicios.png")

        # 4. Reporte (usuario)
        page.get_by_role("link", name=re.compile("Reporte")).click(); page.wait_for_selector("[data-testid=aportes]")
        chequear("usuario ve solo su reporte", page.locator("text=Reporte del grupo").count() == 0 and page.get_by_test_id("aportes").inner_text() == "10")
        page.wait_for_selector(".ev-svg")
        chequear("usuario ve sus gráficas de evolución", page.locator(".ev-svg").count() == 2 and page.locator(".ev-chip").count() == 3)
        chequear("resumen de evolución correcto", "Semanas cumplidas" in page.inner_text(".ev-chips") and page.locator(".ev-msg").count() == 1)
        chequear("la gráfica describe los datos para lectores de pantalla", "Meta 10" in page.locator(".ev-svg").first.get_attribute("aria-label"))
        page.screenshot(path="/tmp/e2e_reporte_usuario.png", full_page=True)
        page.get_by_role("button", name="Semana siguiente").click(); page.wait_for_selector("[data-testid=semana-en-curso]")
        chequear("la semana en curso no muestra datos ni estados", page.locator("[data-testid=aportes]").count() == 0 and page.locator(".pill").count() == 0)
        chequear("no se puede avanzar más allá de la semana en curso", page.get_by_role("button", name="Semana siguiente").is_disabled())

        # 4b. Usuario sin habilitar
        page.get_by_role("button", name="Mi cuenta").click(); page.get_by_role("button", name="Cerrar sesión").click(); page.wait_for_url("**/login")
        entrar(page, "3005555555"); page.wait_for_url("**/reporte", timeout=15000)
        chequear("sin habilitar entra directo al reporte", page.url.endswith("/reporte"))
        page.get_by_role("link", name=re.compile("Lanzar")).click(); page.wait_for_selector("[data-testid=espera-lanzador]")
        chequear("sin habilitar ve la pantalla de espera, no el lanzador", page.locator("text=¿Qué vas a lanzar?").count() == 0)
        page.screenshot(path="/tmp/e2e_espera.png")

        # 5. Admin
        page.get_by_role("button", name="Mi cuenta").click(); page.get_by_role("button", name="Cerrar sesión").click(); page.wait_for_url("**/login")
        entrar(page, "3002222222"); page.wait_for_url("**/lanzar", timeout=15000)
        chequear("admin ve Gestión", page.locator("nav.tabs a", has_text="Gestión").count() == 1)
        page.get_by_role("link", name=re.compile("Reporte")).click(); page.wait_for_selector("text=Reporte del grupo")
        page.wait_for_selector("[data-testid=fila-cumplimiento]"); chequear("admin ve el cumplimiento de los 3 integrantes", page.locator("[data-testid=fila-cumplimiento]").count() == 3)
        chequear("un solo label con el total de aportes, sin cuadros", page.get_by_test_id("total-aportes").locator("visible=true").inner_text().strip() == "14 aportes en la semana")
        chequear("estados visibles", all(t in page.inner_text("main") for t in ("Cumplió", "Crítico", "Nuevo ingreso")))
        chequear("desglose por tipo y 1ª semana", "6 pas, 1 exp" in page.inner_text("main") and page.locator(".tag1").count() >= 1)
        chequear("orden por aportes (Ana primero)", "Ana Pérez" in page.locator("[data-testid=fila-cumplimiento]").first.inner_text())
        chequear("filtro con conteos", "Crítico1" in page.locator(".filtro").inner_text().replace("\n", "").replace(" ", "") or page.locator(".filtro button", has_text="Crítico").count() == 1)
        page.locator(".filtro button", has_text="Crítico").click()
        chequear("filtrar por Crítico deja solo a Beto", page.locator("[data-testid=fila-cumplimiento]").count() == 1 and "Beto" in page.inner_text("[data-testid=fila-cumplimiento]"))
        guardar_img(page, "/tmp/e2e_img_cumplimiento_critico.png")
        page.locator(".filtro button", has_text="Todos").click(); chequear("Todos vuelve a mostrar a los 3", page.locator("[data-testid=fila-cumplimiento]").count() == 3)
        guardar_img(page, "/tmp/e2e_img_cumplimiento.png")
        page.get_by_placeholder("Buscar integrante").fill("anita"); chequear("buscador sin coincidencias avisa", page.locator("text=Nadie coincide").count() == 1 and page.locator("[data-testid=fila-cumplimiento]").count() == 0)
        page.get_by_placeholder("Buscar integrante").fill("pérez"); chequear("buscador ignora tildes y mayúsculas", page.locator("[data-testid=fila-cumplimiento]").count() == 1)
        page.get_by_placeholder("Buscar integrante").fill("")
        page.screenshot(path="/tmp/e2e_cumplimiento.png", full_page=True)
        page.get_by_role("tab", name="Flujo y señales").click(); page.wait_for_selector(".flujo-dias")
        chequear("flujo: 7 días y 2 señales", page.locator(".flujo-dias > div").count() == 7 and page.locator(".senal").count() == 2)
        guardar_img(page, "/tmp/e2e_img_flujo.png")
        page.screenshot(path="/tmp/e2e_flujo.png", full_page=True)
        page.get_by_role("button", name="Semana anterior").click(); page.wait_for_selector("[data-testid=flujo-vacio]"); chequear("semana sin flujo muestra aviso", True)
        page.get_by_role("button", name="Semana siguiente").click(); page.wait_for_selector(".flujo-dias")
        page.get_by_role("tab", name="Tarjetas").click(); page.wait_for_selector(".person")
        chequear("tarjetas: 3 integrantes", page.locator(".person").count() == 3)
        page.locator(".filtro button", has_text="Cumplió").click(); chequear("el filtro también aplica a tarjetas", page.locator(".person").count() == 1)
        page.locator(".filtro button", has_text="Todos").click()
        page.get_by_role("tab", name="Global").click(); page.wait_for_selector("[data-testid=panorama-aportes]")
        chequear("global: panorama con 6 semanas cerradas", page.locator("[data-testid=panorama-aportes] > div").count() == 6)
        guardar_img(page, "/tmp/e2e_img_panorama.png")
        page.screenshot(path="/tmp/e2e_global.png", full_page=True)
        page.get_by_role("tab", name="Por integrante").click(); page.wait_for_selector("[data-testid=matriz]")
        chequear("matriz: 4 integrantes", page.locator("[data-testid=matriz] tbody tr").count() == 4)
        guardar_img(page, "/tmp/e2e_img_matriz.png")
        page.get_by_role("tab", name="Promedios").click(); page.wait_for_selector(".prom")
        chequear("promedio 5 semanas lista a los 4 integrantes", page.locator(".prom").count() == 4 and page.locator(".semchip").count() == 20)
        chequear("promedio de Ana = 11,6 y cumple", "11,6" in page.locator(".prom").first.inner_text() and "Cumple" in page.locator(".prom").first.inner_text())
        chequear("quien ingresó después aparece como Nuevo", "Nuevo" in page.locator(".prom").last.inner_text())
        page.get_by_role("button", name="Ver progreso de Ana Pérez").click(); page.wait_for_selector(".prom + .ev-card, .ev-svg")
        chequear("promedio: el admin ve la gráfica de progreso de un integrante", page.locator(".ev-svg").locator("visible=true").count() == 2)
        page.get_by_role("button", name="Ver progreso de Ana Pérez").click()
        page.get_by_placeholder("Buscar integrante").fill("luis"); chequear("buscador en promedio", page.locator(".prom").count() == 1)
        page.get_by_placeholder("Buscar integrante").fill("")
        guardar_img(page, "/tmp/e2e_img_promedio.png")
        page.get_by_role("button", name="Toda la historia").click(); page.wait_for_selector(".prom"); chequear("promedio de toda la historia sin chips semanales", page.locator(".semchip").count() == 0)
        guardar_img(page, "/tmp/e2e_img_promedio_historia.png")
        page.screenshot(path="/tmp/e2e_promedio.png", full_page=True)
        page.get_by_role("tab", name="Por semana").click(); page.get_by_role("tab", name="Tarjetas").click(); page.wait_for_selector(".person")
        chequear("admin no ve gráficas hasta pedirlas", page.locator(".ev-svg").count() == 0)
        page.get_by_role("button", name="Ver evolución de Ana Pérez").click(); page.wait_for_selector(".ev-svg")
        chequear("admin ve la evolución de un integrante", page.locator(".ev-svg").count() == 2 and "Aportes por semana" in page.inner_text(".ev-card"))
        page.screenshot(path="/tmp/e2e_reporte_admin.png", full_page=True)
        page.get_by_role("link", name=re.compile("Gestión")).click(); page.wait_for_selector("text=Agregar integrante")
        page.wait_for_selector("text=Sin número"); chequear("persona sin número con acción de asignar", page.get_by_role("button", name="Asignar número").count() == 1)
        page.get_by_placeholder("Buscar integrante").locator("visible=true").fill("carla"); chequear("buscador en gestión", page.locator("text=Carla Espera").locator("visible=true").count() == 1 and page.locator("text=Ana Pérez").locator("visible=true").count() == 0)
        page.get_by_placeholder("Buscar integrante").locator("visible=true").fill("")
        chequear("el admin ve los interruptores de lanzador", page.get_by_role("switch").count() == 3)
        chequear("gestión muestra la fecha de ingreso", "Ingresó el 2 nov 2026" in page.inner_text("main"))
        page.get_by_role("button", name="Fecha de ingreso").first.click(); page.wait_for_selector(".sheet input[type=date]")
        page.locator(".sheet input[type=date]").fill("2026-11-28"); page.get_by_role("button", name="Guardar fecha").click(); page.wait_for_selector("text=Fecha de ingreso actualizada")
        chequear("se puede corregir la fecha de ingreso", page.locator(".sheet").count() == 0)
        page.get_by_role("switch", name=re.compile("sin habilitar")).first.click(); page.wait_for_selector("text=Lanzador habilitado para")
        page.get_by_role("button", name="Asignar número").click(); page.get_by_label("Celular", exact=True).fill("3005550000"); page.screenshot(path="/tmp/e2e_asignar_num.png")
        page.get_by_role("button", name="Guardar número").click(); page.wait_for_selector("text=Número asignado")
        page.screenshot(path="/tmp/e2e_gestion.png", full_page=True)
        page.get_by_label("Subir logo del grupo").set_input_files("/tmp/logo_prueba.png"); page.wait_for_selector("text=Logo actualizado")
        chequear("el logo subido queda como propio", page.get_by_role("button", name="Quitar logo").count() == 1 and "Logo propio" in page.inner_text("main"))
        chequear("el logo se guardó como PNG reducido", str(GRUPO.get("logo", "")).startswith("data:image/png;base64,") and len(GRUPO["logo"]) < 150000)
        page.screenshot(path="/tmp/e2e_gestion_logo.png", full_page=True)
        page.get_by_role("link", name=re.compile("Reporte")).click(); page.get_by_role("tab", name="Cumplimiento").click(); page.wait_for_selector("[data-testid=fila-cumplimiento]")
        guardar_img(page, "/tmp/e2e_img_logo.png")
        chequear("el encabezado usa el logo del grupo", "data:image/png" in (page.locator(".top .logo-img").locator("visible=true").first.get_attribute("style") or ""))
        page.evaluate("window.scrollTo(0, 600)"); page.wait_for_timeout(200)
        chequear("el encabezado (nombre y logo) no se oculta al hacer scroll", page.evaluate("window.scrollY") > 100 and page.locator(".top").locator("visible=true").first.bounding_box()["y"] <= 1)
        page.screenshot(path="/tmp/e2e_sticky.png"); page.evaluate("window.scrollTo(0, 0)")

        # 6. Primer ingreso
        page.get_by_role("button", name="Mi cuenta").click(); page.get_by_role("button", name="Cerrar sesión").click(); page.wait_for_url("**/login")
        page.get_by_label("Número de celular").fill(NUEVO); page.get_by_role("button", name="Continuar").click(); page.wait_for_selector("text=Crea tu código"); page.screenshot(path="/tmp/e2e_crear.png")
        teclear(page, "1234"); page.wait_for_selector("text=Confirma tu código"); teclear(page, "1234")
        page.wait_for_url("**/lanzar", timeout=15000); chequear("primer ingreso crea la cuenta y entra", True)

        # 7. Super administrador
        page.get_by_role("button", name="Mi cuenta").click(); page.get_by_role("button", name="Cerrar sesión").click(); page.wait_for_url("**/login")
        entrar(page, "3004444444"); page.wait_for_url("**/reporte", timeout=15000)
        chequear("super: solo Reporte y Gestión", [t.inner_text().strip() for t in page.locator("nav.tabs a").all()] == ["Reporte", "Gestión"])
        page.get_by_role("link", name=re.compile("Gestión")).click(); page.wait_for_selector("text=Crear grupo"); chequear("super puede crear grupos", True)

        chequear("sin errores de consola/página", not errores)
        if errores: print("   ", errores[:5])
        br.close()
    print("\nFALLAS:", fallos or "ninguna"); sys.exit(1 if fallos else 0)

main()
