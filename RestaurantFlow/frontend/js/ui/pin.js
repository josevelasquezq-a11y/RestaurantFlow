/**
 * Modal de autorización con PIN (D-08).
 * solicitarPin({ mensaje }, accion): abre el teclado; al presionar OK llama a accion(pin).
 * Si accion lanza un error de PIN (403 PIN_INVALIDO / PIN_SIN_AUTORIDAD), el modal sigue
 * abierto para reintentar, como indica API_CONTRATO §2.4. Otros errores se devuelven al formulario.
 */
import { h } from "./componentes.js";

let buffer = "";
let pendiente = null;

const $ = id => document.getElementById(id);

function dibujarPuntos() {
  const largo = Math.max(4, buffer.length);
  $("pin-dots").innerHTML = Array.from({ length: largo }, (_, i) =>
    `<div class="pin-dot ${i < buffer.length ? "filled" : ""}"></div>`).join("");
}

function mostrarError(texto) {
  const el = $("pin-error");
  el.textContent = texto || "";
  el.classList.toggle("hidden", !texto);
}

function cerrar(resultado) {
  $("pin-modal").classList.remove("open");
  buffer = "";
  const p = pendiente;
  pendiente = null;
  if (p) p.resolver(resultado);
}

async function confirmar() {
  if (buffer.length < 4 || !pendiente) {
    mostrarError("El PIN tiene de 4 a 6 dígitos.");
    return;
  }
  const pin = buffer;
  const { accion, rechazar } = pendiente;
  $("pin-modal").querySelectorAll("button").forEach(b => (b.disabled = true));
  try {
    const resultado = await accion(pin);
    cerrar({ ok: true, resultado });
  } catch (error) {
    if (["PIN_INVALIDO", "PIN_SIN_AUTORIDAD"].includes(error.codigo)) {
      buffer = "";
      dibujarPuntos();
      mostrarError(error.message);
    } else {
      $("pin-modal").classList.remove("open");
      buffer = "";
      pendiente = null;
      rechazar(error);
    }
  } finally {
    $("pin-modal").querySelectorAll("button").forEach(b => (b.disabled = false));
  }
}

function tecla(valor) {
  if (valor === "cancelar") return cerrar({ ok: false });
  if (valor === "borrar") buffer = "";
  else if (valor === "ok") return confirmar();
  else if (buffer.length < 6) buffer += valor;
  mostrarError("");
  dibujarPuntos();
}

export function iniciarPin() {
  $("pin-modal").addEventListener("click", e => {
    const b = e.target.closest("[data-pin]");
    if (b) tecla(b.dataset.pin);
  });
  document.addEventListener("keydown", e => {
    if (!$("pin-modal").classList.contains("open")) return;
    if (/^[0-9]$/.test(e.key)) tecla(e.key);
    else if (e.key === "Backspace") { buffer = buffer.slice(0, -1); dibujarPuntos(); }
    else if (e.key === "Enter") { e.preventDefault(); tecla("ok"); }
    else if (e.key === "Escape") tecla("cancelar");
  });
}

/**
 * @returns Promise<{ ok: boolean, resultado? }>  ok=false si el usuario canceló
 */
export function solicitarPin({ mensaje }, accion) {
  return new Promise((resolver, rechazar) => {
    buffer = "";
    pendiente = { accion, resolver, rechazar };
    $("pin-mensaje").innerHTML = h(mensaje);
    mostrarError("");
    dibujarPuntos();
    $("pin-modal").classList.add("open");
  });
}
