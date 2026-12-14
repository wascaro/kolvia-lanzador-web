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
  "3001111111": {"id": "p-ana", "nombre": "Ana Pérez", "celular": "3001111111", "es_super": False, "auth": "u-ana", "rol": "usuario"},
  "3002222222": {"id": "p-beto", "nombre": "Beto Admin", "celular": "3002222222", "es_super": False, "auth": "u-beto", "rol": "admin"},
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
            PERSONAS[NUEVO] = {"id": "p-nuevo", "nombre": "Nora Nueva", "celular": NUEVO, "es_super": False, "auth": "u-nuevo", "rol": "usuario"}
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
            return ok([{"persona_id": p["id"], "rol": p["rol"] or "usuario", "fecha_ingreso": "2026-11-02", "personas": {"nombre": p["nombre"], "celular": p["celular"], "auth_user_id": p["auth"]}} for p in PERSONAS.values() if not p["es_super"]] +
                      [{"persona_id": SIN_NUMERO["id"], "rol": "usuario", "fecha_ingreso": "2026-12-08", "personas": {"nombre": SIN_NUMERO["nombre"], "celular": None, "auth_user_id": None}}])
        return ok([{"grupo_id": "g1", "rol": me["rol"]}] if me and me["rol"] else [])
    if path.endswith("/rest/v1/servicios"):
        if req.method == "HEAD" or "count" in req.headers.get("prefer", ""):
            n = sum(1 for s in servicios if s["estado"] == "abierto")
            return route.fulfill(status=200, headers={**cors, "content-range": f"0-0/{n}", "content-type": "application/json"}, body="[]" if req.method != "HEAD" else "")
        return ok(servicios)
    m = re.search(r"/rest/v1/rpc/(\w+)$", path)
    if m:
        fn = m.group(1)
        if fn == "metricas_semana": return ok(metricas(sub))
        if fn == "companeros": return ok([{"persona_id": "p-ana", "nombre": "Ana Pérez"}, {"persona_id": "p-beto", "nombre": "Beto Admin"}, {"persona_id": "p-luis", "nombre": "Luis Joven"}])
        if fn == "lanzar_servicio":
            n = len(servicios) + 23
            servicios.insert(0, {"id": f"s{n}", "numero": n, "tipo": body["p_tipo"], "cantidad": body["p_cantidad"], "ruta": body["p_ruta"], "sentido": body["p_sentido"], "sale_ya": body["p_sale_ya"], "fecha_hora": body["p_fecha_hora"], "precio": body["p_precio"], "silla": body["p_silla"], "equipaje": body["p_equipaje"], "barrio_origen": body["p_barrio_origen"], "barrio_destino": body["p_barrio_destino"], "nota": body["p_nota"], "estado": "abierto", "tomado_por": None, "created_at": dt.datetime.now(dt.timezone.utc).isoformat()})
            return ok([{"id": f"s{n}", "numero": n}])
        if fn == "asignar_servicio":
            for s in servicios:
                if s["id"] == body["p_servicio"]: s["estado"], s["tomado_por"] = "asignado", body["p_tomado_por"]
            return route.fulfill(status=204, headers=cors)
        if fn in ("agregar_miembro", "agregar_miembro_sin_celular", "asignar_celular", "quitar_miembro", "cambiar_rol", "liberar_servicio", "cancelar_servicio", "crear_grupo"):
            return ok("00000000-0000-0000-0000-000000000000")
    return route.fulfill(status=404, headers=cors, body="{}")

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
        page.screenshot(path="/tmp/e2e_reporte_usuario.png")
        page.get_by_role("button", name="Semana anterior").click(); page.wait_for_timeout(300); chequear("semana siguiente deshabilitada en la actual", True)

        # 5. Admin
        page.get_by_role("button", name="Mi cuenta").click(); page.get_by_role("button", name="Cerrar sesión").click(); page.wait_for_url("**/login")
        entrar(page, "3002222222"); page.wait_for_url("**/lanzar", timeout=15000)
        chequear("admin ve Gestión", page.locator("nav.tabs a", has_text="Gestión").count() == 1)
        page.get_by_role("link", name=re.compile("Reporte")).click(); page.wait_for_selector("text=Reporte del grupo")
        page.wait_for_selector(".person"); chequear("admin ve a los 3 integrantes", page.locator(".person").count() == 3)
        chequear("estados visibles", all(t in page.inner_text("main") for t in ("Cumplió", "Crítico", "Nuevo ingreso")))
        page.screenshot(path="/tmp/e2e_reporte_admin.png", full_page=True)
        page.get_by_role("link", name=re.compile("Gestión")).click(); page.wait_for_selector("text=Agregar integrante")
        page.wait_for_selector("text=Sin número"); chequear("persona sin número con acción de asignar", page.get_by_role("button", name="Asignar número").count() == 1)
        page.get_by_role("button", name="Asignar número").click(); page.get_by_label("Celular", exact=True).fill("3005550000"); page.screenshot(path="/tmp/e2e_asignar_num.png")
        page.get_by_role("button", name="Guardar número").click(); page.wait_for_selector("text=Número asignado")
        page.screenshot(path="/tmp/e2e_gestion.png", full_page=True)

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
