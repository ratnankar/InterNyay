package com.internyay.scraper;

import java.util.List;

public final class DistrictLeaveUrls {

    private DistrictLeaveUrls() {
    }

    public record DistrictInfo(
            String court,
            String district,
            String url
    ) {
    }

    public static final List<DistrictInfo> URLS = List.of(

            new DistrictInfo(
                    "Saket",
                    "South",
                    "https://southdelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Saket",
                    "South East",
                    "https://southeastdelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Dwarka",
                    "South West",
                    "https://southwestdelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Patiala House",
                    "New Delhi",
                    "https://newdelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Tis Hazari",
                    "Central",
                    "https://centraldelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Tis Hazari",
                    "West",
                    "https://westdelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Karkardooma",
                    "East",
                    "https://eastdelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Karkardooma",
                    "North East",
                    "https://northeast.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Karkardooma",
                    "Shahdara",
                    "https://shahdara.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Rohini",
                    "North",
                    "https://northdelhi.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Rohini",
                    "North West",
                    "https://rohini.dcourts.gov.in/judges-on-leave/"
            ),

            new DistrictInfo(
                    "Gurugram",
                    "Gurugram",
                    "https://gurugram.dcourts.gov.in/judges-on-leave/"
            )
    );
}
