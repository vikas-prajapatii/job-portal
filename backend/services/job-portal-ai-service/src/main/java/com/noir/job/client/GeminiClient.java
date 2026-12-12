package com.noir.job.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.genai.Client;
import com.google.genai.types.Content;
import com.google.genai.types.GenerateContentConfig;
import com.google.genai.types.GenerateContentResponse;
import com.google.genai.types.Part;
import com.noir.job.config.GeminiProperties;
import com.noir.job.exception.AiServiceException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class GeminiClient {

    private static final List<String> FALLBACK_MODELS = List.of(
            "gemini-3.5-flash-lite",
            "gemini-flash-lite-latest",
            "gemini-3.8-flash",
            "gemini-flash-latest"
    );

    private final Client genAiClient;
    private final GeminiProperties props;
    private final ObjectMapper objectMapper;

    public String generateText(String systemInstruction, String prompt) {
        return callText(systemInstruction, prompt,
                (float) props.getTemperature(), props.getMaxOutputTokens());
    }

    public <T> T generateJson(String systemInstruction, String prompt, Class<T> responseType) {
        return callJson(systemInstruction, prompt, responseType);
    }

    // ── private helpers ──────────────────────────────────────────────────────

    private String callText(String systemInstruction, String prompt, float temperature, int maxTokens) {
        GenerateContentConfig config = buildConfig(systemInstruction, temperature, maxTokens, false);
        String text = generateWithFallback(prompt, config);
        log.debug("Gemini response received, length: {}", text != null ? text.length() : 0);
        return text;
    }

    private <T> T callJson(String systemInstruction, String prompt, Class<T> responseType) {
        int jsonMaxTokens = Math.max(props.getMaxOutputTokens(), 8192);
        GenerateContentConfig config = buildConfig(systemInstruction, 0.3f, jsonMaxTokens, true);
        String raw = generateWithFallback(prompt, config);
        String cleaned = cleanJsonResponse(raw);
        try {
            return objectMapper.readValue(cleaned, responseType);
        } catch (Exception e) {
            log.error("Failed to parse Gemini JSON response: {} | raw={}", e.getMessage(),
                    cleaned.length() > 300 ? cleaned.substring(0, 300) : cleaned);
            throw new AiServiceException("AI returned invalid JSON. Please try again.");
        }
    }

    private String generateWithFallback(String prompt, GenerateContentConfig config) {
        List<String> candidates = buildModelCandidates();
        Exception lastError = null;
        for (int i = 0; i < candidates.size(); i++) {
            String model = candidates.get(i);
            try {
                GenerateContentResponse response = genAiClient.models.generateContent(model, prompt, config);
                String text = response.text();
                if (text == null || text.isBlank()) {
                    throw new AiServiceException("Gemini returned an empty response. Please try again.");
                }
                return text;
            } catch (AiServiceException e) {
                throw e;
            } catch (Exception e) {
                lastError = e;
                boolean hasNext = i < candidates.size() - 1;
                if (hasNext && isRetryableModelError(e)) {
                    log.warn("Gemini model '{}' failed ({}); falling back to '{}'",
                            model, e.getMessage(), candidates.get(i + 1));
                    continue;
                }
                log.error("Error calling Gemini API (model={}): {}", model, e.getMessage());
                throw new AiServiceException("Failed to get response from Gemini: " + e.getMessage());
            }
        }
        String msg = lastError != null ? lastError.getMessage() : "No Gemini models available";
        throw new AiServiceException("Failed to get response from Gemini: " + msg);
    }

    private List<String> buildModelCandidates() {
        List<String> candidates = new ArrayList<>();
        String configured = props.getModel() != null ? props.getModel().trim() : "";
        // Avoid leading with gemini-3.8-flash if remote Config Server hasn't refreshed yet (it frequently stalls >20s).
        if (!configured.isBlank() && !"gemini-3.8-flash".equals(configured)) {
            candidates.add(configured);
        }
        for (String fallback : FALLBACK_MODELS) {
            if (!candidates.contains(fallback)) {
                candidates.add(fallback);
            }
        }
        return candidates;
    }

    private boolean isRetryableModelError(Exception e) {
        Throwable cur = e;
        while (cur != null) {
            String msg = cur.getMessage();
            if (msg != null) {
                String lower = msg.toLowerCase();
                if (lower.contains("429") || lower.contains("503") || lower.contains("500") || lower.contains("404")
                        || lower.contains("too many requests") || lower.contains("quota exceeded")
                        || lower.contains("service unavailable") || lower.contains("timed out")
                        || lower.contains("timeout") || lower.contains("connection") || lower.contains("closed")) {
                    return true;
                }
            }
            cur = cur.getCause();
        }
        return false;
    }

    private String cleanJsonResponse(String raw) {
        if (raw == null) return "";
        String trimmed = raw.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline != -1) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
            trimmed = trimmed.trim();
        }
        int firstObj = trimmed.indexOf('{');
        int lastObj = trimmed.lastIndexOf('}');
        if (firstObj > 0 && lastObj > firstObj) {
            return trimmed.substring(firstObj, lastObj + 1);
        }
        return trimmed;
    }

    private GenerateContentConfig buildConfig(String systemInstruction,
                                              float temperature, int maxTokens, boolean jsonMode) {
        GenerateContentConfig.Builder builder = GenerateContentConfig.builder()
                .temperature(temperature)
                .maxOutputTokens(maxTokens);

        if (systemInstruction != null && !systemInstruction.isBlank()) {
            builder.systemInstruction(Content.fromParts(Part.fromText(
                    systemInstruction)));
        }
        if (jsonMode) {
            builder.responseMimeType("application/json");
        }
        return builder.build();
    }
}
