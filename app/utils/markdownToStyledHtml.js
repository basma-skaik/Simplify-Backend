const showdown = require("showdown");

/**
 * Converts Markdown text to styled HTML for PDF generation.
 * @param {string} markdownText - The Markdown content to convert.
 * @returns {string} Styled HTML content.
 */
function markdownToStyledHtml(markdownText) {
  const converter = new showdown.Converter();
  let html = converter.makeHtml(markdownText || "");

  const styled = `
  <!doctype html>
  <html>
  <head>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body {
        font-family: "Arial", sans-serif;
        color: #222;
        line-height: 1.5;
        margin: 30px;
      }
      h2 {
        color: #003366;
        border-bottom: 2px solid #003366;
        padding-bottom: 6px;
        margin-top: 28px;
      }
      h3 {
        color: #0055aa;
        font-weight: 700;
        margin-top: 18px;
      }
      p { margin: 8px 0; }
      ul, ol { margin: 8px 0 8px 20px; }
      .speaker-notes {
        background: #f7fbff;
        border-left: 4px solid #0055aa;
        padding: 10px 12px;
        margin: 12px 0;
      }
      .question { margin: 8px 0; }
      .question .answer
      code { background: #eee; padding: 2px 6px; border-radius: 4px; }
      sup { vertical-align: super; font-size: 0.8em; }
    </style>
  </head>
  <body>
    ${html}
  </body>
  </html>
  `;

  return styled;
}

module.exports = markdownToStyledHtml;
