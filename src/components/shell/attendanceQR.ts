export async function attendanceQR(action: string, fields: object) {
  const response = await fetch("/api/attendance-qr", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...fields }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
