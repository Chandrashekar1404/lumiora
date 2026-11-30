package com.lumiora.common.web;

import com.lumiora.common.constants.AppConstants;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.Set;

/**
 * Builds safe {@link Pageable}s from request parameters: negative pages are
 * clamped to 0, size to 1..{@value AppConstants#MAX_PAGE_SIZE}, and only
 * whitelisted properties may be used for sorting.
 */
public final class PageRequests {

    private PageRequests() {
    }

    /**
     * @param sort "property" or "property,asc|desc"; ignored if the property is not allowed
     */
    public static Pageable of(Integer page, Integer size, String sort, Set<String> allowedSort, Sort defaultSort) {
        int safePage = page == null || page < 0 ? 0 : page;
        int safeSize = size == null || size < 1
                ? AppConstants.DEFAULT_PAGE_SIZE
                : Math.min(size, AppConstants.MAX_PAGE_SIZE);
        return PageRequest.of(safePage, safeSize, parseSort(sort, allowedSort, defaultSort));
    }

    public static Pageable of(Integer page, Integer size, Sort defaultSort) {
        return of(page, size, null, Set.of(), defaultSort);
    }

    private static Sort parseSort(String sort, Set<String> allowed, Sort defaultSort) {
        if (sort == null || sort.isBlank()) {
            return defaultSort;
        }
        String[] parts = sort.split(",");
        String property = parts[0].trim();
        if (!allowed.contains(property)) {
            return defaultSort;
        }
        Sort.Direction direction = parts.length > 1 && "desc".equalsIgnoreCase(parts[1].trim())
                ? Sort.Direction.DESC
                : Sort.Direction.ASC;
        return Sort.by(direction, property);
    }

    /** Normalizes an optional free-text search parameter (blank → null). */
    public static String search(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
