package com.internyay.scraper;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.internyay.scraper.DistrictPortalClient.Option;
import com.internyay.scraper.DistrictPortalClient.SubmitResult;
import lombok.extern.slf4j.Slf4j;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.CookieManager;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.Collectors;
import java.util.zip.GZIPInputStream;

// Reads a cause list from a district court's own website (for example southdelhi.dcourts.gov.in, page "Cause List / Daily
// Board"), instead of the eCourts Services portal. Every district site is a WordPress (S3WaaS) site with the same form:
// court complex, court number, date, civil / criminal and a CAPTCHA, all sent to /wp-admin/admin-ajax.php
@Slf4j
@Component
public class DistrictSiteClient {

    private static final String USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            + "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
    private static final String ID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
    private static final int CAPTCHA_ID_LENGTH = 40;
    private static final Duration WHOLE_REQUEST = Duration.ofSeconds(45);
    // A court list that keeps growing past this many "load more" pages is not a cause list we should keep reading
    private static final int MAX_MORE_PAGES = 50;
    private static final Duration COURT_LIST_TTL = Duration.ofMinutes(30);

    // One visit of a district site: its cookies, the CAPTCHA token the page carries and the court complexes it offers
    public static final class SiteSession {
        private final HttpClient http;
        private final String base;
        private final String pageUrl;
        private final String tokenName;
        private final String tokenValue;
        private final List<Option> complexes;
        // The CAPTCHA the page itself shows is used for the first answer, every later one is a new picture
        private String captchaId;
        private boolean pageCaptchaUsed;

        private SiteSession(HttpClient http, String base, String pageUrl, String tokenName, String tokenValue,
                            List<Option> complexes, String captchaId) {
            this.http = http;
            this.base = base;
            this.pageUrl = pageUrl;
            this.tokenName = tokenName;
            this.tokenValue = tokenValue;
            this.complexes = complexes;
            this.captchaId = captchaId;
        }
    }

    // What to ask the site for: the court complex (its establishment codes), the court (the site's own value) and civil / criminal
    public record Selection(String complexValue, String courtValue, String courtText, String kind) {}

    public record More(Map<String, String> form, String page, String estCode) {}

    public record FirstPage(SubmitResult result, List<More> more) {}

    private record CachedCourts(Instant at, List<Option> courts) {}

    private final ObjectMapper mapper = new ObjectMapper();
    private final SecureRandom random = new SecureRandom();
    private final Map<String, CachedCourts> courtCache = new ConcurrentHashMap<>();
    private final String pagePath;

    public DistrictSiteClient(
            @Value("${causelist.district-site.page-path:cause-list-%e2%81%84-daily-board/}") String pagePath) {
        this.pagePath = pagePath.startsWith("/") ? pagePath.substring(1) : pagePath;
    }

    // Opens the Cause List page of the district site (baseUrl like https://southdelhi.dcourts.gov.in/)
    public SiteSession open(String baseUrl) throws IOException {
        String base = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
        String pageUrl = base + pagePath;

        HttpClient http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .cookieHandler(new CookieManager())
                .followRedirects(HttpClient.Redirect.NORMAL)
                .connectTimeout(Duration.ofSeconds(15))
                .build();

        long began = System.currentTimeMillis();
        HttpResponse<String> response = send(http, browserHeaders(HttpRequest.newBuilder(URI.create(pageUrl)))
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
                .header("Accept-Encoding", "gzip")
                .timeout(Duration.ofSeconds(30))
                .GET()
                .build());

        if (response.statusCode() != 200) {
            throw new IOException("the cause list page " + pageUrl + " answered HTTP " + response.statusCode());
        }

        log.info("District site timing: page {} ms, {} chars, {}", System.currentTimeMillis() - began,
                response.body().length(), base);

        Document page = Jsoup.parse(response.body(), pageUrl);

        // The page carries a hidden token field (its name changes with the site) that goes along with the CAPTCHA
        Element token = page.selectFirst("#siwp_captcha_container_0 input[type=hidden][name^=tok_]");
        if (token == null) token = page.selectFirst("input[type=hidden][name^=tok_]");

        if (token == null) {
            throw new IOException("the cause list page " + pageUrl + " has no CAPTCHA token, its page may have changed");
        }

        List<Option> complexes = new ArrayList<>();
        for (Element option : page.select("select#est_code option")) {
            String value = option.attr("value").trim();
            if (!value.isEmpty()) complexes.add(new Option(value, option.text().trim()));
        }

        if (complexes.isEmpty()) {
            throw new IOException("the cause list page " + pageUrl + " lists no court complex, its page may have changed");
        }

        Element captchaField = page.selectFirst("input#input_siwp_captcha_id_0");
        String captchaId = captchaField != null && !captchaField.attr("value").isBlank()
                ? captchaField.attr("value").trim() : newCaptchaId();

        return new SiteSession(http, base, pageUrl, token.attr("name"), token.attr("value"), complexes, captchaId);
    }

    // The court complexes of the site (value = the establishment codes the form sends, text = the complex name)
    public List<Option> complexes(SiteSession session) {
        return session.complexes;
    }

    // The courts of one court complex: value is the site's own court value, text like "56 MS. AMBIKA SINGH - District Judge - 01"
    public List<Option> courts(SiteSession session, Option complex) throws IOException {
        String key = session.base + "|" + complex.value();
        CachedCourts cached = courtCache.get(key);

        if (cached != null && Duration.between(cached.at(), Instant.now()).compareTo(COURT_LIST_TTL) < 0) {
            return cached.courts();
        }

        Map<String, String> form = new LinkedHashMap<>();
        form.put("service_type", "courtComplex");
        form.put("est_code", complex.value());
        form.put("cause_type", "2");
        form.put("scid", session.captchaId);
        form.put(session.tokenName, session.tokenValue);
        form.put("es_ajax_request", "1");
        form.put("action", "get_court_lists");

        JsonNode answer = post(session, form);

        if (!answer.path("success").asBoolean()) {
            throw new IOException("the court list of " + complex.text() + " was refused: " + messageOf(answer.get("data")));
        }

        List<Option> courts = new ArrayList<>();
        for (Element option : Jsoup.parseBodyFragment(answer.path("data").asText()).select("option")) {
            String value = option.attr("value").trim();
            if (!value.isEmpty()) courts.add(new Option(value, option.text().trim()));
        }

        if (!courts.isEmpty()) courtCache.put(key, new CachedCourts(Instant.now(), courts));
        return courts;
    }

    // A new CAPTCHA picture. The site's CAPTCHA is used once: every answer needs a picture of its own
    public byte[] captcha(SiteSession session) throws IOException {
        if (session.pageCaptchaUsed) {
            session.captchaId = newCaptchaId();
        }
        session.pageCaptchaUsed = true;
        long began = System.currentTimeMillis();

        HttpResponse<byte[]> response = within(session.http, browserHeaders(HttpRequest.newBuilder(
                            URI.create(session.base + "?_siwp_captcha&id=" + session.captchaId)))
                    .header("Accept", "image/avif,image/webp,image/png,image/*,*/*;q=0.8")
                    .header("Referer", session.pageUrl)
                    .timeout(Duration.ofSeconds(30))
                    .GET()
                    .build(), HttpResponse.BodyHandlers.ofByteArray());

        log.info("District site timing: captcha image {} ms", System.currentTimeMillis() - began);

        if (response.statusCode() != 200 || response.body().length == 0) {
            throw new IOException("CAPTCHA image request answered HTTP " + response.statusCode());
        }
        return response.body();
    }

    // Asks for the cause list of one court on a date. On success `html` holds every table of the list (all pages)
    public SubmitResult submit(SiteSession session, Selection selection, LocalDate date, String captcha) throws IOException {
        FirstPage first = firstPage(session, selection, date, captcha);
        if (first.more().isEmpty()) return first.result();
        return new SubmitResult(false, first.result().html() + remaining(session, first.more()), "");
    }

    public FirstPage firstPage(SiteSession session, Selection selection, LocalDate date, String captcha) throws IOException {
        Map<String, String> form = new LinkedHashMap<>();
        form.put("service_type", "courtComplex");
        form.put("est_code", selection.complexValue());
        form.put("court", selection.courtValue());
        // The form's date picker writes month/day/year, e.g. 11/5/2026
        form.put("date", date.getMonthValue() + "/" + date.getDayOfMonth() + "/" + date.getYear());
        form.put("cause_type", "cri".equals(selection.kind()) ? "3" : "2");
        form.put("scid", session.captchaId);
        form.put(session.tokenName, session.tokenValue);
        form.put("siwp_captcha_value", captcha.trim());
        form.put("es_ajax_request", "1");
        form.put("submit", "Search");
        form.put("action", "get_causes");

        JsonNode answer = post(session, form);

        if (answer.path("success").asBoolean()) {
            String html = answer.path("data").asText();

            if (!html.toLowerCase().contains("<table")) {
                String text = Jsoup.parse(html).text();
                return new FirstPage(new SubmitResult(false, null, text.isBlank() ? "no cause list returned" : text), List.of());
            }
            return new FirstPage(new SubmitResult(false, html, ""), morePages(form, html));
        }

        String message = messageOf(answer.get("data"));
        boolean captchaRejected = message.toLowerCase().contains("captcha");

        if (!captchaRejected) {
            log.info("District site answered without a cause list: {}", abbreviate(message));
        }
        return new FirstPage(new SubmitResult(captchaRejected, null, message), List.of());
    }

    private List<More> morePages(Map<String, String> form, String firstHtml) {
        List<More> more = new ArrayList<>();

        for (Element table : Jsoup.parseBodyFragment(firstHtml).select(".distTableContent")) {
            if (table.selectFirst(".loadMoreCasesHolder") == null) continue;

            String nextPage = table.attr("data-next-page");
            if (!nextPage.isBlank()) more.add(new More(form, nextPage, table.attr("data-est-code")));
        }
        return more;
    }

    public String remaining(SiteSession session, List<More> more) throws IOException {
        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<String>> tables = more.stream().map(m -> pool.submit(() -> pagesOf(session, m))).toList();
            StringBuilder all = new StringBuilder();
            for (Future<String> table : tables) all.append(table.get());
            return all.toString();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("interrupted while waiting for the district site");
        } catch (ExecutionException e) {
            throw new IOException(e.getCause().getMessage(), e.getCause());
        }
    }

    private String pagesOf(SiteSession session, More table) throws IOException {
        StringBuilder pages = new StringBuilder();
        String nextPage = table.page();

        for (int i = 0; i < MAX_MORE_PAGES && !nextPage.isBlank(); i++) {
            Map<String, String> form = new LinkedHashMap<>(table.form());
            form.remove("est_code");
            if (!table.estCode().isBlank()) form.put("est_code", table.estCode());
            form.put("page", nextPage);
            form.put("loadmore_clicked", "1");

            JsonNode answer = post(session, form);

            if (!answer.path("success").asBoolean()) {
                log.warn("District site: page {} of a cause list table was refused: {}", nextPage,
                        messageOf(answer.get("data")));
                break;
            }

            String html = answer.path("data").asText();
            pages.append('\n').append(html);

            Document next = Jsoup.parseBodyFragment(html);
            Element root = next.selectFirst(".distTableContent");
            nextPage = root != null && next.selectFirst(".loadMoreCasesHolder") != null
                    ? root.attr("data-next-page") : "";
        }
        return pages.toString();
    }

    private JsonNode post(SiteSession session, Map<String, String> form) throws IOException {
        String encoded = form.entrySet().stream()
                .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8) + "="
                        + URLEncoder.encode(e.getValue() == null ? "" : e.getValue(), StandardCharsets.UTF_8))
                .collect(Collectors.joining("&"));

        String origin = URI.create(session.base).getScheme() + "://" + URI.create(session.base).getAuthority();

        long began = System.currentTimeMillis();
        HttpResponse<String> response = send(session.http, browserHeaders(HttpRequest.newBuilder(
                        URI.create(session.base + "wp-admin/admin-ajax.php")))
                .header("Accept", "application/json, text/javascript, */*; q=0.01")
                .header("Origin", origin)
                .header("Referer", session.pageUrl)
                .header("X-Requested-With", "XMLHttpRequest")
                .header("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
                .header("Accept-Encoding", "gzip")
                .timeout(Duration.ofSeconds(40))
                .POST(HttpRequest.BodyPublishers.ofString(encoded))
                .build());

        log.info("District site timing: {} page {} {} ms, {} chars", form.get("action"), form.getOrDefault("page", "1"),
                System.currentTimeMillis() - began, response.body().length());

        if (response.statusCode() == 429) {
            throw new IOException("the district site asked us to slow down (HTTP 429)");
        }
        if (response.statusCode() != 200) {
            throw new IOException("the district site answered HTTP " + response.statusCode() + ": " + abbreviate(response.body()));
        }

        JsonNode node;

        try {
            node = mapper.readTree(response.body());
        } catch (IOException e) {
            node = null;
        }

        if (node == null || !node.isObject()) {
            throw new IOException("the district site answered with something that is not a cause list reply: "
                    + abbreviate(response.body()));
        }
        return node;
    }

    // The site's error text: a JSON string like {"message":"..."}, an object with a message, or plain text
    private String messageOf(JsonNode data) {
        if (data == null || data.isNull()) return "";

        try {
            JsonNode node = data.isTextual() ? mapper.readTree(data.asText()) : data;
            if (node != null && node.has("message")) return Jsoup.parse(node.get("message").asText()).text();
        } catch (IOException ignored) {
        }
        return data.isTextual() ? Jsoup.parse(data.asText()).text() : data.toString();
    }

    private HttpResponse<String> send(HttpClient http, HttpRequest request) throws IOException {
        return within(http, request, info -> {
            boolean gzip = info.headers().firstValue("Content-Encoding").map("gzip"::equalsIgnoreCase).orElse(false);
            return HttpResponse.BodySubscribers.mapping(HttpResponse.BodySubscribers.ofByteArray(), body -> text(body, gzip));
        });
    }

    private static String text(byte[] body, boolean gzip) {
        if (!gzip) return new String(body, StandardCharsets.UTF_8);
        try (GZIPInputStream in = new GZIPInputStream(new ByteArrayInputStream(body))) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    // The request's own timeout stops counting once the site starts to answer, so a reply that stalls half way would be
    // waited for without end. This limits the whole exchange
    private <T> HttpResponse<T> within(HttpClient http, HttpRequest request, HttpResponse.BodyHandler<T> body) throws IOException {
        CompletableFuture<HttpResponse<T>> answer = http.sendAsync(request, body);
        try {
            return answer.get(WHOLE_REQUEST.toSeconds(), TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            answer.cancel(true);
            Thread.currentThread().interrupt();
            throw new IOException("interrupted while waiting for the district site");
        } catch (TimeoutException e) {
            answer.cancel(true);
            throw new IOException("the district site did not finish answering in time");
        } catch (ExecutionException e) {
            throw new IOException("the district site could not be read: " + e.getCause().getMessage(), e.getCause());
        }
    }

    private HttpRequest.Builder browserHeaders(HttpRequest.Builder builder) {
        return builder
                .header("User-Agent", USER_AGENT)
                .header("Accept-Language", "en-US,en;q=0.9");
    }

    private String newCaptchaId() {
        StringBuilder id = new StringBuilder(CAPTCHA_ID_LENGTH);
        for (int i = 0; i < CAPTCHA_ID_LENGTH; i++) id.append(ID_CHARS.charAt(random.nextInt(ID_CHARS.length())));
        return id.toString();
    }

    private static String abbreviate(String text) {
        String flat = text == null ? "" : text.replaceAll("\\s+", " ").trim();
        return flat.length() <= 300 ? flat : flat.substring(0, 300) + "...";
    }
}
