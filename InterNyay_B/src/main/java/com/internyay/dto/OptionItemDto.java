package com.internyay.dto;

public record OptionItemDto(Long id, String listKey, String parent, String value, String label,
                            int sortOrder, boolean enabled, boolean locked) {}
