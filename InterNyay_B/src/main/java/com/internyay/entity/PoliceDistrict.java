package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "police_districts")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PoliceDistrict {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "police_range", length = 100)
    private String policeRange;

    @Column(length = 100)
    private String court;

    @Column(name = "default_type", length = 50)
    private String defaultType;

    @Column(length = 500)
    private String hq;

    @Column(name = "dcp_post",    length = 200) private String dcpPost;
    @Column(name = "dcp_address", length = 500) private String dcpAddress;
    @Column(name = "dcp_email",   length = 200) private String dcpEmail;
    @Column(name = "dcp_phone",   length = 100) private String dcpPhone;

    @Column(name = "caw_post",    length = 200) private String cawPost;
    @Column(name = "caw_address", length = 500) private String cawAddress;
    @Column(name = "caw_email",   length = 200) private String cawEmail;
    @Column(name = "caw_phone",   length = 100) private String cawPhone;

    @Builder.Default
    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;
}
