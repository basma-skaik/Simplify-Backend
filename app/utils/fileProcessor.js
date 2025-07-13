const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const PptxParser =
  require("node-pptx-parser").default || require("node-pptx-parser");
const unzipper = require("unzipper");
const { execFile } = require("child_process");

// Dynamic temp image directory per file type
function getTempImageDirForFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  const baseTempDir = path.resolve(__dirname, "../../temp_images");

  switch (ext) {
    case ".docx":
    case ".doc":
      return path.join(baseTempDir, "word", "media");
    case ".pptx":
    case ".ppt":
      return path.join(baseTempDir, "ppt", "media");
    case ".png":
    case ".jpg":
    case ".jpeg":
    case ".bmp":
    case ".gif":
    case ".tiff":
    case ".webp":
      return path.join(baseTempDir, "images");
    default:
      return path.join(baseTempDir, "others");
  }
}

// Ensure directory exists (create if not)
function ensureDirExists(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Helper function to run OCR on images
async function ocrImages(imagePaths) {
  let ocrText = "";

  for (const imgPath of imagePaths) {
    const absolutePath = path.isAbsolute(imgPath)
      ? imgPath
      : path.resolve(imgPath);
    console.log(`Running Python OCR on: ${absolutePath}`);

    ocrText += await new Promise((resolve, reject) => {
      execFile(
        "python",
        [path.join(__dirname, "ocr_helper.py"), absolutePath],
        (error, stdout, stderr) => {
          if (error) {
            console.error(`Python OCR failed for ${absolutePath}`, stderr);
            return reject(error);
          }
          resolve(stdout);
        }
      );
    });
    ocrText += "\n";
  }

  return ocrText.trim();
}

async function convertPdfToDocx(pdfPath) {
  // Resolve path to your python script inside utils folder
  const pythonScriptPath = path.resolve(__dirname, "convert_pdf_to_docx.py");

  // Output DOCX path (same folder as PDF, replace extension)
  const docxPath = pdfPath.replace(/\.pdf$/i, ".docx");

  return new Promise((resolve, reject) => {
    execFile(
      "python", // Assumes python command is available in PATH
      [pythonScriptPath, pdfPath, docxPath],
      (error, stdout, stderr) => {
        if (error) {
          console.error("Python script error:", stderr);
          return reject(error);
        }
        if (!fs.existsSync(docxPath)) {
          return reject(new Error("DOCX conversion failed, file not created"));
        }
        resolve(docxPath);
      }
    );
  });
}

// ---------------- PDF Handler ----------------
async function handlePDF(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const parsed = await pdfParse(dataBuffer);
  const plainText = parsed.text.trim();

  if (plainText.length > 0) {
    console.log("PDF contains extractable text, using direct extraction.");
    return plainText;
  }

  console.log("No text found in PDF, converting PDF to Word...");

  try {
    const docxPath = await convertPdfToDocx(filePath); // your Python converter call
    return await handleDocx(docxPath); // your existing DOCX handler
  } catch (err) {
    console.error("Failed to convert PDF to Word:", err);
    throw err;
  }
}

// ---------------- DOCX Handler ----------------
async function handleDocx(filePath) {
  const TEMP_IMAGE_DIR = getTempImageDirForFile(filePath);
  ensureDirExists(TEMP_IMAGE_DIR);

  const dataBuffer = fs.readFileSync(filePath); // Read the file as buffer
  const result = await mammoth.extractRawText({ buffer: dataBuffer });
  const text = result.value;

  const imagePaths = [];
  const zip = fs
    .createReadStream(filePath)
    .pipe(unzipper.Parse({ forceStream: true }));

  for await (const entry of zip) {
    const fileName = entry.path;
    if (
      fileName.startsWith("word/media/") &&
      /\.(png|jpe?g)$/i.test(fileName)
    ) {
      const imgPath = path.join(TEMP_IMAGE_DIR, path.basename(fileName));
      console.log("Extracted image path:", imgPath);
      imagePaths.push(imgPath);
      entry.pipe(fs.createWriteStream(imgPath));
    } else {
      entry.autodrain();
    }
  }

  // Process images sequentially and handle OCR
  const ocrText = await ocrImages(imagePaths);

  // Now we will delete the images one by one, checking if they exist
  for (const img of imagePaths) {
    try {
      if (fs.existsSync(img)) {
        // Check if the file exists before trying to delete it
        fs.unlinkSync(img); // Delete the image file
        console.log(`Deleted image: ${img}`);
      } else {
        console.log(`Image not found, skipping deletion: ${img}`);
      }
    } catch (err) {
      console.error("Failed to delete image", img, err);
    }
  }

  console.log(`Word OCR Text: ${ocrText.trim()}`);
  return `${text.trim()}\n\n[OCR Text from Word Images:]\n${ocrText.trim()}`;
}

// ---------------- PPTX Handler ----------------
async function handlePptx(filePath) {
  const TEMP_IMAGE_DIR = getTempImageDirForFile(filePath);
  ensureDirExists(TEMP_IMAGE_DIR);

  try {
    const parser = new PptxParser(filePath);
    const slidesTextContent = await parser.extractText();
    const text = slidesTextContent.map((slide) => slide.text).join("\n\n");

    if (text.trim().length > 0) {
      // If extracted text exists, return it directly without OCR
      console.log(
        "PowerPoint contains extractable text, using direct extraction."
      );
      return text.trim();
    }

    // No extractable text found, fallback to OCR on embedded images
    console.log("No text found in PowerPoint, extracting images for OCR...");

    const imagePaths = [];
    const zip = fs
      .createReadStream(filePath)
      .pipe(unzipper.Parse({ forceStream: true }));

    for await (const entry of zip) {
      const fileName = entry.path;
      if (
        fileName.startsWith("ppt/media/") &&
        /\.(png|jpe?g)$/i.test(fileName)
      ) {
        const imgPath = path.join(TEMP_IMAGE_DIR, path.basename(fileName));
        console.log("Extracted image path:", imgPath);
        imagePaths.push(imgPath);
        entry.pipe(fs.createWriteStream(imgPath));
      } else {
        entry.autodrain();
      }
    }

    const ocrText = await ocrImages(imagePaths);
    imagePaths.forEach((img) => {
      if (fs.existsSync(img)) fs.unlinkSync(img);
    });

    console.log(`PowerPoint OCR Text: ${ocrText.trim()}`);
    return `${text.trim()}\n\n[OCR Text from PowerPoint Images:]\n${ocrText.trim()}`;
  } catch (error) {
    console.error("Error processing PPTX:", error);
    throw error;
  }
}

// ---------------- Image Handler ----------------
async function handleImage(filePath) {
  console.log("Processing OCR on single image file:", filePath);
  const ocrText = await ocrImages([filePath]);
  return ocrText;
}

// ---------------- Main Handler ----------------
async function extractTextAndImagesFromFile(filePath) {
  filePath = typeof filePath === "string" ? filePath : filePath.path;
  const ext = path.extname(filePath);
  let extractedContent = "";

  if (ext === ".pdf") {
    extractedContent = await handlePDF(filePath);
  } else if (ext === ".docx" || ext === ".doc") {
    extractedContent = await handleDocx(filePath);
  } else if (ext === ".pptx" || ext === ".ppt") {
    extractedContent = await handlePptx(filePath);
  } else if (
    ext === ".png" ||
    ext === ".jpg" ||
    ext === ".jpeg" ||
    ext === ".bmp" ||
    ext === ".gif" ||
    ext === ".tiff" ||
    ext === ".webp"
  ) {
    extractedContent = await handleImage(filePath);
  } else {
    throw new Error("Unsupported file type: " + ext);
  }

  return extractedContent; // Return the extracted content including text and OCR
}

module.exports = { extractTextAndImagesFromFile };
