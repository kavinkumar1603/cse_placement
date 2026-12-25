import { describe, expect, it } from "vitest";
import {
  classifyDriveFile,
  extractGoogleDriveFolderId,
  getGoogleDriveEmbedUrl,
  getGoogleDriveFolderOpenUrl,
  isValidOptionalGoogleDriveUrl,
  parseEmbeddedFolderHtml,
  parseStoredStudentDocuments,
  serializeStudentDocuments,
} from "@/lib/google-drive";

describe("google-drive URL helpers", () => {
  it("extracts folder IDs from standard sharing URLs", () => {
    expect(
      extractGoogleDriveFolderId(
        "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing"
      )
    ).toBe("1AbCdEfGhIjKlMnOpQrStUvWxYz");

    expect(
      extractGoogleDriveFolderId(
        "https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQrSt_12345"
      )
    ).toBe("1AbCdEfGhIjKlMnOpQrSt_12345");

    expect(
      extractGoogleDriveFolderId(
        "https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrSt-99999"
      )
    ).toBe("1AbCdEfGhIjKlMnOpQrSt-99999");

    expect(
      extractGoogleDriveFolderId(
        "https://drive.google.com/embeddedfolderview?id=1AbCdEfGhIjKlMnOpQrStUv#list"
      )
    ).toBe("1AbCdEfGhIjKlMnOpQrStUv");
  });

  it("rejects non-Google-Drive hosts and invalid URLs", () => {
    expect(
      extractGoogleDriveFolderId("https://evil.example.com/drive/folders/1AbCdEfGhIjKlMnOp")
    ).toBeNull();
    expect(extractGoogleDriveFolderId("not-a-url")).toBeNull();
    expect(extractGoogleDriveFolderId("javascript:alert(1)")).toBeNull();
    expect(extractGoogleDriveFolderId("")).toBeNull();
  });

  it("builds embed and open URLs in grid or list mode", () => {
    const url = "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing";
    expect(getGoogleDriveEmbedUrl(url, "grid")).toBe(
      "https://drive.google.com/embeddedfolderview?id=1AbCdEfGhIjKlMnOp#grid"
    );
    expect(getGoogleDriveEmbedUrl(url, "list")).toBe(
      "https://drive.google.com/embeddedfolderview?id=1AbCdEfGhIjKlMnOp#list"
    );
    expect(getGoogleDriveFolderOpenUrl(url)).toBe(
      "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp"
    );
  });

  it("supports single Google Drive file URLs", () => {
    const fileUrl =
      "https://drive.google.com/file/d/1H7nSqMrqo_PD3GxK6N5__ObaYjZ8LOkj/view?usp=sharing";
    expect(extractGoogleDriveFolderId(fileUrl)).toBe(
      "1H7nSqMrqo_PD3GxK6N5__ObaYjZ8LOkj"
    );
    expect(getGoogleDriveEmbedUrl(fileUrl)).toBe(
      "https://drive.google.com/file/d/1H7nSqMrqo_PD3GxK6N5__ObaYjZ8LOkj/preview"
    );
    expect(getGoogleDriveFolderOpenUrl(fileUrl)).toBe(
      "https://drive.google.com/file/d/1H7nSqMrqo_PD3GxK6N5__ObaYjZ8LOkj/view"
    );
    expect(isValidOptionalGoogleDriveUrl(fileUrl)).toBe(true);
  });

  it("allows empty optional values", () => {
    expect(isValidOptionalGoogleDriveUrl("")).toBe(true);
    expect(isValidOptionalGoogleDriveUrl("   ")).toBe(true);
    expect(
      isValidOptionalGoogleDriveUrl("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp")
    ).toBe(true);
    expect(isValidOptionalGoogleDriveUrl("https://example.com/folder")).toBe(false);
  });

  it("parses and serializes multiple named documents and legacy single URLs", () => {
    const legacy =
      "https://drive.google.com/file/d/1H7nSqMrqo_PD3GxK6N5__ObaYjZ8LOkj/view?usp=sharing";
    expect(parseStoredStudentDocuments(legacy)).toEqual([
      {
        id: "legacy-doc",
        label: "Offer Letter",
        url: "https://drive.google.com/file/d/1H7nSqMrqo_PD3GxK6N5__ObaYjZ8LOkj/view",
      },
    ]);

    const docs = [
      {
        id: "1",
        label: "Resume",
        url: "https://drive.google.com/file/d/1H7nSqMrqo_PD3GxK6N5__ObaYjZ8LOkj/view",
      },
      {
        id: "2",
        label: "Image",
        url: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view",
      },
    ];
    const serialized = serializeStudentDocuments(docs);
    expect(serialized).not.toBeNull();
    expect(parseStoredStudentDocuments(serialized)).toEqual(docs);
    expect(serializeStudentDocuments([])).toBeNull();
  });

  it("classifies files and parses embedded Google Drive folder HTML", () => {
    expect(classifyDriveFile("Aadhisesan_Resume.pdf")).toBe("resume");
    expect(classifyDriveFile("Passport_Photo.jpg")).toBe("image");
    expect(classifyDriveFile("SPAN_Offer_Letter.pdf")).toBe("offer_letter");
    expect(classifyDriveFile("10th_Marksheet.pdf")).toBe("certificate");
    expect(classifyDriveFile("notes.txt")).toBe("other");

    const sampleHtml = `
      <div class="flip-entry" id="entry-1AbCdEfGhIjKlMnOp111">
        <a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp111/view?usp=drive_web">
          <div class="flip-entry-title">Priya_Resume.pdf</div>
        </a>
      </div>
      <div class="flip-entry" id="entry-1AbCdEfGhIjKlMnOp222">
        <a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp222/view?usp=drive_web">
          <div class="flip-entry-title">student_image.png</div>
        </a>
      </div>
      <div class="flip-entry" id="entry-1AbCdEfGhIjKlMnOp333">
        <a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp333/view?usp=drive_web">
          <div class="flip-entry-title">Offer_Letter.pdf</div>
        </a>
      </div>
    `;
    const parsed = parseEmbeddedFolderHtml(sampleHtml);
    expect(parsed.length).toBe(3);
    expect(parsed[0]).toMatchObject({
      id: "1AbCdEfGhIjKlMnOp111",
      name: "Priya_Resume.pdf",
      category: "resume",
      openUrl: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp111/view",
      previewUrl: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp111/preview",
    });
    expect(parsed[1]).toMatchObject({
      id: "1AbCdEfGhIjKlMnOp222",
      name: "student_image.png",
      category: "image",
    });
  });
});
