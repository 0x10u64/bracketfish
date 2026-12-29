import headerComponent from "../components/header.html?raw";

export const escapeHtml = (value: string) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      (
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }) as Record<string, string>
      )[character],
  );

export const serveHtml = (content: string) => {
  return new Response(content.replaceAll("{header}", headerComponent), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
};

export default { escapeHtml, serveHtml };
