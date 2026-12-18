export function reportCsv(rows: (string | number)[][]) {
  return (
    "data:text/csv;charset=utf-8," +
    encodeURIComponent(
      "\uFEFF" +
        rows
          .map((row) =>
            row
              .map((value) => {
                const text = String(value);
                return (
                  '"' +
                  (/^[\s]*[=+@-]/.test(text) ? "'" : "") +
                  text.replaceAll('"', '""') +
                  '"'
                );
              })
              .join(","),
          )
          .join("\r\n"),
    )
  );
}
