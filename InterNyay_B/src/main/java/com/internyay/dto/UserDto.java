package com.internyay.dto;

import com.internyay.entity.User;
import lombok.*;

import java.time.LocalDateTime;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class UserDto {

    public Long id;
    public String name;
    public String email;
    public String phone;
    public String barNo;
    public String specialization;
    public String chamber;
    public String profilePicture;

    public String upiId;
    public String qrImage;

    public String planCode;
    public Integer associateLimit;

    public String role;
    public Boolean active;
    public Boolean selfDeactivated;
    public LocalDateTime createdAt;

    public String advocateCode;

    public Boolean passwordSet;
    public Boolean googleLinked;
    public Boolean txnPinSet;
    public java.util.List<Long> courtPreferenceIds;

    public Long advocateId;
    public String advocateName;
    public String advocateBarNo;

    public Long corporateId;
    public boolean corporateAccount;
    public String corporateName;

    public static UserDto from(User u, String qrImage) {
        User adv = u.getAdvocate();
        return UserDto.builder()
                .id(u.getId())
                .name(u.getName())
                .email(u.getEmail())
                .phone(u.getPhone())
                .barNo(u.getBarNo())
                .specialization(u.getSpecialization())
                .chamber(u.getChamber())
                .profilePicture(u.getProfilePicture())
                .upiId(u.getUpiId())
                .qrImage(qrImage)
                .role(u.getRole())
                .planCode(u.isAdvocate() ? (u.getPlanCode() == null ? "FREE" : u.getPlanCode()) : null)
                .associateLimit(u.isAdvocate() ? u.getAssociateLimit() : null)
                .active(u.getActive())
                .selfDeactivated(Boolean.TRUE.equals(u.getSelfDeactivated()))
                .createdAt(u.getCreatedAt())
                .advocateId(adv != null ? adv.getId() : null)
                .advocateName(adv != null ? adv.getName() : null)
                .advocateBarNo(adv != null ? adv.getBarNo() : null)
                .corporateAccount(u.isCorporateAccount())
                .corporateId(u.getCorporate() != null ? u.getCorporate().getId() : null)
                .corporateName(u.getCorporate() != null ? u.getCorporate().getName() : null)
                .build();
    }

    public static UserDto fromSelf(User u, String qrImage) {
        UserDto dto = from(u, qrImage);
        dto.advocateCode = u.isAdvocate() ? u.getAdvocateCode() : null;
        dto.passwordSet = u.hasPassword();
        dto.googleLinked = u.getGoogleId() != null;
        dto.txnPinSet = u.hasTxnPin();
        dto.courtPreferenceIds = com.internyay.util.CourtPreferences.parse(u.getCourtPreferences());
        return dto;
    }
}
