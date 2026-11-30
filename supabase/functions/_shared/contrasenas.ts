// Reglas de contraseña robusta (las mismas que muestra el panel)
export function validarContrasena(pw: string, datos: { nombre?: string; email?: string } = {}): string | null {
  if (pw.length < 12) return "La contraseña debe tener al menos 12 caracteres.";
  if (!/[a-záéíóúñ]/.test(pw) || !/[A-ZÁÉÍÓÚÑ]/.test(pw)) return "Usa mayúsculas y minúsculas.";
  if (!/\d/.test(pw)) return "Incluye al menos un número.";
  if (!/[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]/.test(pw)) return "Incluye al menos un símbolo.";
  const bajo = pw.toLowerCase();
  const partes = [...(datos.nombre ?? "").toLowerCase().split(/\s+/), (datos.email ?? "").toLowerCase().split("@")[0]].filter((x) => x.length >= 4);
  if (partes.some((x) => bajo.includes(x))) return "No uses tu nombre ni tu correo en la contraseña.";
  return null;
}
