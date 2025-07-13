import sys
from PIL import Image
import pytesseract

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

def ocr_image(image_path):
    img = Image.open(image_path)
    img = img.convert('L')  # grayscale
    img = img.resize((1000, int(img.height * 1000 / img.width)))  # resize width=1000px
    text = pytesseract.image_to_string(img, lang='eng', config='--psm 6 --oem 1')
    return text

if __name__ == "__main__":
    image_path = sys.argv[1]
    print(ocr_image(image_path))
