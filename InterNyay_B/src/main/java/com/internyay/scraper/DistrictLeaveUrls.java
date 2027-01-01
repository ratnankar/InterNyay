package com.internyay.scraper;

import com.internyay.util.CourtStates;

import java.util.List;
import java.util.Set;

public final class DistrictLeaveUrls {

    private DistrictLeaveUrls() {
    }

    public record DistrictInfo(
            String court,
            String district,
            String url,
            String state
    ) {
    }

    public static final List<DistrictInfo> URLS = List.of(

            new DistrictInfo(
                    "Saket",
                    "South",
                    "https://southdelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Saket",
                    "South East",
                    "https://southeastdelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Dwarka",
                    "South West",
                    "https://southwestdelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Patiala House",
                    "New Delhi",
                    "https://newdelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Tis Hazari",
                    "Central",
                    "https://centraldelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Tis Hazari",
                    "West",
                    "https://westdelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Karkardooma",
                    "East",
                    "https://eastdelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Karkardooma",
                    "North East",
                    "https://northeast.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Karkardooma",
                    "Shahdara",
                    "https://shahdara.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Rohini",
                    "North",
                    "https://northdelhi.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Rohini",
                    "North West",
                    "https://rohini.dcourts.gov.in/judges-on-leave/",
                    CourtStates.DELHI
            ),

            new DistrictInfo(
                    "Gurugram",
                    "Gurugram",
                    "https://gurugram.dcourts.gov.in/judges-on-leave/",
                    CourtStates.HARYANA
            ),

            new DistrictInfo(
                    "Faridabad District Court",
                    "Faridabad",
                    "https://faridabad.dcourts.gov.in/judges-on-leave/",
                    CourtStates.HARYANA
            ),

            new DistrictInfo(
                    "G B Nagar District Court Complex",
                    "Gautam Buddha Nagar",
                    "https://gbnagar.dcourts.gov.in/judges-on-leave/",
                    CourtStates.UTTAR_PRADESH
            )
    );

    private static final Set<String> SEVERAL_COMPLEXES = Set.of("Gautam Buddha Nagar");

    public static String courtLabel(DistrictInfo info) {
        return SEVERAL_COMPLEXES.contains(info.district()) ? info.district() : info.court();
    }
}
