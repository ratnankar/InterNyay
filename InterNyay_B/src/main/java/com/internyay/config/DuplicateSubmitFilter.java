package com.internyay.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.SequenceInputStream;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class DuplicateSubmitFilter extends OncePerRequestFilter {

    private static final int MAX_BODY_BYTES = 1_000_000;

    private final Set<String> running = ConcurrentHashMap.newKeySet();
    private final ObjectMapper objectMapper;

    public DuplicateSubmitFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String method = request.getMethod();
        boolean writes = "POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method)
                || "PATCH".equalsIgnoreCase(method) || "DELETE".equalsIgnoreCase(method);
        String type = request.getContentType();
        boolean jsonOrEmpty = type == null || type.toLowerCase().startsWith(MediaType.APPLICATION_JSON_VALUE);
        return !writes || !jsonOrEmpty || request.getRequestURI().startsWith("/api/chat")
                || request.getRequestURI().startsWith("/api/cause-list/")
                || request.getRequestURI().startsWith("/api/whatsapp/webhook");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {

        if (request.getContentLengthLong() > MAX_BODY_BYTES) {
            chain.doFilter(request, response);
            return;
        }

        byte[] head = request.getInputStream().readNBytes(MAX_BODY_BYTES + 1);
        if (head.length > MAX_BODY_BYTES) {
            chain.doFilter(new CachedBodyRequest(request, head, request.getInputStream()), response);
            return;
        }

        CachedBodyRequest wrapped = new CachedBodyRequest(request, head, null);
        String key = fingerprint(wrapped);

        if (!running.add(key)) {
            response.setStatus(HttpStatus.CONFLICT.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(response.getWriter(), Map.of(
                    "message", "This was already submitted and is still being saved. Please wait a moment."));
            return;
        }

        try {
            chain.doFilter(wrapped, response);
        } finally {
            running.remove(key);
        }
    }

    private String fingerprint(CachedBodyRequest request) {
        String auth = String.valueOf(request.getHeader("Authorization"));
        String query = request.getQueryString() == null ? "" : "?" + request.getQueryString();
        return sha256(auth) + "|" + request.getMethod() + "|" + request.getRequestURI() + query + "|" + sha256(request.body());
    }

    private static String sha256(String text) {
        return sha256(text.getBytes(StandardCharsets.UTF_8));
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static final class CachedBodyRequest extends HttpServletRequestWrapper {
        private final byte[] body;
        private final InputStream source;

        CachedBodyRequest(HttpServletRequest request, byte[] body, InputStream rest) {
            super(request);
            this.body = body;
            ByteArrayInputStream head = new ByteArrayInputStream(body);
            this.source = rest == null ? head : new SequenceInputStream(head, rest);
        }

        byte[] body() {
            return body;
        }

        @Override
        public ServletInputStream getInputStream() {
            InputStream in = source;
            return new ServletInputStream() {
                private boolean finished;

                @Override public int read() throws IOException {
                    int b = in.read();
                    if (b == -1) finished = true;
                    return b;
                }
                @Override public int read(byte[] b, int off, int len) throws IOException {
                    int n = in.read(b, off, len);
                    if (n == -1) finished = true;
                    return n;
                }
                @Override public boolean isFinished() { return finished; }
                @Override public boolean isReady() { return true; }
                @Override public void setReadListener(ReadListener listener) { }
            };
        }

        @Override
        public BufferedReader getReader() {
            String enc = getCharacterEncoding();
            Charset charset = enc == null ? StandardCharsets.UTF_8 : Charset.forName(enc);
            return new BufferedReader(new InputStreamReader(getInputStream(), charset));
        }
    }
}
