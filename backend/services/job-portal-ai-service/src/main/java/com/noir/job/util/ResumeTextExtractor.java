package com.noir.job.util;

import com.noir.job.exception.ResumeAnalysisException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.hwpf.extractor.WordExtractor;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.Set;

/**
 * Extracts plain text from uploaded PDF, DOC, DOCX, and TXT resume files.
 */
public final class ResumeTextExtractor {

    private static final long MAX_FILE_SIZE_BYTES = 10L * 1024 * 1024;
    private static final int MAX_EXTRACTED_CHARS = 20_000;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "doc", "docx", "txt");

    private ResumeTextExtractor() {}

    public static String extract(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResumeAnalysisException("Please upload a resume file to analyze");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new ResumeAnalysisException("Resume file must not exceed 10 MB");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ResumeAnalysisException("Failed to read uploaded resume file");
        }
        return extract(bytes, file.getOriginalFilename());
    }

    public static String extract(byte[] bytes, String originalFilename) {
        if (bytes == null || bytes.length == 0) {
            throw new ResumeAnalysisException("Please upload a resume file to analyze");
        }
        if (bytes.length > MAX_FILE_SIZE_BYTES) {
            throw new ResumeAnalysisException("Resume file must not exceed 10 MB");
        }

        String fileName = sanitizeFileName(originalFilename);
        String ext = extractExtension(fileName);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ResumeAnalysisException("Only PDF, DOC, DOCX, and TXT files are supported");
        }

        String rawText = switch (ext) {
            case "pdf" -> extractPdf(bytes);
            case "docx" -> extractDocx(bytes);
            case "doc" -> extractDoc(bytes);
            case "txt" -> new String(bytes, StandardCharsets.UTF_8);
            default -> throw new ResumeAnalysisException("Unsupported file format: " + ext);
        };

        String normalized = rawText == null ? "" : rawText.replaceAll("\\r\\n?", "\n").trim();
        if (normalized.isEmpty()) {
            throw new ResumeAnalysisException(
                    "Could not extract readable text from this file. Please ensure it is not a scanned image PDF.");
        }
        return normalized.length() > MAX_EXTRACTED_CHARS
                ? normalized.substring(0, MAX_EXTRACTED_CHARS)
                : normalized;
    }

    public static String sanitizeFileName(String originalName) {
        if (originalName == null || originalName.isBlank()) return "resume.pdf";
        return Paths.get(originalName).getFileName().toString();
    }

    private static String extractExtension(String fileName) {
        int idx = fileName.lastIndexOf('.');
        if (idx < 0 || idx == fileName.length() - 1) return "";
        return fileName.substring(idx + 1).toLowerCase(Locale.ROOT);
    }

    private static String extractPdf(byte[] bytes) {
        try (PDDocument document = Loader.loadPDF(bytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            return stripper.getText(document);
        } catch (IOException ex) {
            throw new ResumeAnalysisException("Invalid or corrupted PDF file");
        }
    }

    private static String extractDocx(byte[] bytes) {
        try (XWPFDocument doc = new XWPFDocument(new ByteArrayInputStream(bytes));
             XWPFWordExtractor extractor = new XWPFWordExtractor(doc)) {
            return extractor.getText();
        } catch (Exception ex) {
            throw new ResumeAnalysisException("Invalid or corrupted DOCX file");
        }
    }

    private static String extractDoc(byte[] bytes) {
        try (HWPFDocument doc = new HWPFDocument(new ByteArrayInputStream(bytes));
             WordExtractor extractor = new WordExtractor(doc)) {
            return extractor.getText();
        } catch (Exception ex) {
            throw new ResumeAnalysisException("Invalid or corrupted DOC file");
        }
    }
}
