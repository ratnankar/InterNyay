package com.internyay.util;

import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// eCourts often gives only "Uncontested--DISPOSED" as the Nature of Disposal: the case is over, but not how.
// The result is then read from the wording of the final order. It only answers on a clear operative statement:
// an empty answer is better than a wrong one
public final class DisposalOutcomes {

    private DisposalOutcomes() {}

    // Words of a Nature of Disposal that say nothing about the result
    private static final Pattern FILLER = Pattern.compile("\\b(?:un)?contested\\b|\\bdisposed\\b|\\bdisposal\\b|\\botherwise\\b|\\bof\\b|\\boff\\b|\\bcase\\b|[^a-z]");

    public static boolean isGeneric(String nature) {
        return nature == null || FILLER.matcher(nature.toLowerCase(Locale.ROOT)).replaceAll("").isEmpty();
    }

    private static final String VERB = "\\b(?:is|are|stands?)\\s+(?:(?:hereby|accordingly|thus|also)\\s+){0,2}";

    private static final Pattern COMPOUNDED = verdict("\\b(?:offences?|matter|case|complaint)\\b[^.]{0,80}?" + VERB + "compounded\\b");
    private static final Pattern ACQUITTED = verdict(VERB + "acquitted\\b");
    private static final Pattern CONVICTED = verdict(VERB + "(?:held\\s+guilty\\s+and\\s+)?convicted\\b");
    private static final Pattern DISCHARGED = verdict("\\baccused\\b[^.]{0,80}?" + VERB + "discharged\\b");
    private static final Pattern SETTLED = verdict("\\b(?:matter|dispute|case|suit|complaint)\\b[^.]{0,60}?" + VERB + "(?:amicably\\s+)?settled\\b");
    private static final Pattern DECREED = verdict("\\bsuit\\b[^.]{0,80}?" + VERB + "decreed\\b");
    private static final Pattern ALLOWED = verdict("\\b(?:suit|petition|appeal)\\b[^.]{0,80}?" + VERB + "allowed\\b");
    private static final Pattern DISMISSED = verdict("\\b(?:suit|petition|complaint|appeal)\\b[^.]{0,80}?" + VERB + "dismissed\\b");

    // Text that speaks of somebody else's or an earlier result, or of bonds, not of this decision
    private static final Pattern NOT_THIS = Pattern.compile("co-?accused|vide\\s+(?:order|judge?ment)|\\bbonds?\\b|suret|\\bwhether\\b|\\bif\\b");

    private static Pattern verdict(String regex) {
        return Pattern.compile(regex);
    }

    // The result the order states, empty when it states none or states opposite ones (partly convicted, partly acquitted)
    public static Optional<String> fromOrderText(String orderText) {
        if (orderText == null) return Optional.empty();
        String text = orderText.toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");

        boolean convicted = states(CONVICTED, text);
        boolean acquitted = states(ACQUITTED, text);
        if (states(COMPOUNDED, text)) return convicted ? Optional.empty() : Optional.of("Compounded");
        if (convicted && acquitted) return Optional.empty();
        if (convicted) return Optional.of("Convicted");
        if (acquitted) return Optional.of("Acquitted");
        if (states(DISCHARGED, text)) return Optional.of("Discharged");
        if (states(SETTLED, text)) return Optional.of("Settled");

        boolean dismissed = states(DISMISSED, text);
        boolean decreed = states(DECREED, text);
        boolean allowed = states(ALLOWED, text);
        if (dismissed && (decreed || allowed)) return Optional.empty();
        if (decreed) return Optional.of("Decreed");
        if (allowed) return Optional.of("Allowed");
        return dismissed ? Optional.of("Dismissed") : Optional.empty();
    }

    private static boolean states(Pattern pattern, String text) {
        Matcher m = pattern.matcher(text);
        while (m.find()) {
            String around = text.substring(Math.max(0, m.start() - 60), m.end());
            // only the current sentence
            around = around.substring(around.lastIndexOf(". ") + 1);
            if (!NOT_THIS.matcher(around).find()) return true;
        }
        return false;
    }

    // "Uncontested--DISPOSED" with the result "Acquitted" becomes "Uncontested--Acquitted"
    public static String combine(String generic, String outcome) {
        int dash = generic == null ? -1 : generic.indexOf("--");
        return dash > 0 ? generic.substring(0, dash).trim() + "--" + outcome : outcome;
    }
}
