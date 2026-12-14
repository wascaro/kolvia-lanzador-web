"""Con el build por defecto (sin NEXT_PUBLIC_MOSTRAR_SERVICIOS) la pestaña Servicios no existe y su ruta redirige.
Reutiliza el backend simulado de mock_e2e.py. Uso: python3 e2e/oculto.py"""
import re, sys
src = open(__file__.replace("oculto.py", "mock_e2e.py")).read().replace("\nmain()\n", "\n")
ns = {}; exec(compile(src, "mock", "exec"), ns)
from playwright.sync_api import sync_playwright
ok = True
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = br.new_context(viewport={"width": 390, "height": 844}); page = ctx.new_page()
    ctx.route(re.compile(r"https://mock\.supabase\.test/.*"), ns["handler"])
    ns["entrar"](page, "3001111111"); page.wait_for_url("**/lanzar", timeout=15000)
    nav = [t.inner_text().strip() for t in page.locator("nav.tabs a").all()]
    print("menú:", nav); ok &= "Servicios" not in " ".join(nav)
    page.goto(ns["BASE"] + "/servicios", wait_until="networkidle"); page.wait_for_url("**/lanzar", timeout=10000)
    print("redirige a /lanzar:", page.url.endswith("/lanzar")); ok &= page.url.endswith("/lanzar")
    br.close()
print("OK" if ok else "FALLA"); sys.exit(0 if ok else 1)
