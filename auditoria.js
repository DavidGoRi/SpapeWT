(async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const W = document.documentElement.clientWidth;
  const desplazables = "#lu-modos,#veh-categorias,#lu-variantes,#lu-naciones,#noticias-etiquetas,#prox-filtros,.mini-lista,.segmentos.desplazable,.articulo table";
  const nombre = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "") + (el.textContent ? " «" + el.textContent.trim().slice(0, 25) + "»" : "");
  // Dentro de una fila con desplazamiento lateral (overflow-x: auto) salirse es lo normal
  const enDesplazable = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === "auto" || o === "scroll") return true; } return false; };
  function revisar(raiz) {
    const fuera = [], cortado = [], solapes = [];
    raiz.querySelectorAll("*").forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || el.closest("#kofi-float,.fondo,svg,dialog:not([open]),.lector-cab,.solo-lector,.saltar") || (W <= 900 && el.closest(".filtros:not(.abierto)"))) return;
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      if (!el.closest(desplazables) && !enDesplazable(el) && cs.transform === "none" && (r.right > W + 1 || r.left < -1)) fuera.push(nombre(el) + ` [${Math.round(r.left)}-${Math.round(r.right)}]`);
      if (/^(BUTTON|A|SPAN|B|SMALL|H1|H2|H3|P|LABEL|SELECT)$/.test(el.tagName) && el.scrollWidth > el.clientWidth + 2 && cs.textOverflow !== "ellipsis" && cs.overflowX !== "auto" && el.clientWidth > 0 && !el.closest(desplazables + ",.esqueleto"))
        cortado.push(nombre(el) + ` [${el.scrollWidth}>${el.clientWidth}]`);
    });
    // Solapes entre botones hermanos de los controles segmentados y chips
    raiz.querySelectorAll(".segmentos, .chips, .br-fila, .lu-tres, .lu-cab-tres, .meta").forEach((c) => {
      const hijos = [...c.children].filter((x) => x.getBoundingClientRect().width && !x.classList.contains("pastilla"));
      for (let i = 1; i < hijos.length; i++) {
        const a = hijos[i - 1].getBoundingClientRect(), b = hijos[i].getBoundingClientRect();
        if (Math.abs(a.top - b.top) < 4 && a.right > b.left + 2) solapes.push(nombre(hijos[i - 1]) + " ↔ " + nombre(hijos[i]));
      }
    });
    return { fuera: [...new Set(fuera)].slice(0, 8), cortado: [...new Set(cortado)].slice(0, 8), solapes: [...new Set(solapes)].slice(0, 8) };
  }
  const res = { ancho: W };
  for (const v of ["noticias", "vehiculos", "proximos", "lineups"]) {
    location.hash = "#" + v;
    await w(2600);
    document.querySelectorAll(".revela").forEach((e) => e.classList.add("visto"));
    document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} });
    window.scrollTo(0, 99999); await w(900); window.scrollTo(0, 0); await w(300);
    document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} });
    res[v] = revisar(document.body);
  }
  // Ventanas
  const abrir = async (hash, k) => {
    location.hash = hash; await w(2200);
    document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} });
    res[k] = revisar(document.querySelector("#modal"));
    document.querySelector("[data-cerrar]")?.click(); await w(500);
  };
  await abrir("#noticia/" + (document.querySelector(".noticia")?.dataset.id || "10346"), "lector");
  await abrir("#vehiculo/j_22m1a", "ficha");
  location.hash = "#lineups"; await w(1200);
  document.querySelector("#abrir-generador").click(); await w(1500);
  document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} });
  res.generador = revisar(document.querySelector("#modal"));
  document.querySelector("[data-cerrar]")?.click(); await w(500);
  document.querySelector("#abrir-busqueda").click(); await w(300);
  const pt = document.querySelector("#paleta-texto"); pt.value = "tiger"; pt.dispatchEvent(new Event("input")); await w(700);
  document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} });
  res.busqueda = revisar(document.querySelector("#paleta"));
  document.querySelector("#paleta").close();
  res.scrollW = document.documentElement.scrollWidth;
  window.__auditoria = res;
  return res;
})();
