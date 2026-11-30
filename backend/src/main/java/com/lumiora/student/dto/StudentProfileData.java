package com.lumiora.student.dto;

import com.lumiora.student.entity.Gender;
import com.lumiora.student.entity.StudentProfile;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/**
 * Student profile fields, used both in requests (partial update: null =
 * unchanged) and responses.
 */
public record StudentProfileData(

        @Size(max = 50, message = "Admission number must be at most 50 characters")
        String admissionNumber,

        @Past(message = "Date of birth must be in the past")
        LocalDate dateOfBirth,

        Gender gender,

        @Size(max = 255, message = "Address must be at most 255 characters")
        String address,

        @Size(max = 100, message = "City must be at most 100 characters")
        String city,

        @Size(max = 100, message = "State must be at most 100 characters")
        String state,

        @Size(max = 20, message = "Postal code must be at most 20 characters")
        String postalCode,

        @Size(max = 100, message = "Country must be at most 100 characters")
        String country,

        @Size(max = 100, message = "Guardian name must be at most 100 characters")
        String guardianName,

        @Pattern(regexp = "^\\+?[0-9]{7,14}$", message = "Guardian phone must be 7-14 digits, optionally starting with +")
        String guardianPhone,

        @Email(message = "Invalid guardian email")
        @Size(max = 100, message = "Guardian email must be at most 100 characters")
        String guardianEmail,

        @Size(max = 50, message = "Guardian relation must be at most 50 characters")
        String guardianRelation,

        @Size(max = 150, message = "Qualification must be at most 150 characters")
        String highestQualification,

        @Size(max = 150, message = "Institution must be at most 150 characters")
        String institution,

        @Size(max = 1000, message = "Notes must be at most 1000 characters")
        String notes) {

    public static StudentProfileData from(StudentProfile profile) {
        if (profile == null) {
            return null;
        }
        return new StudentProfileData(
                profile.getAdmissionNumber(),
                profile.getDateOfBirth(),
                profile.getGender(),
                profile.getAddress(),
                profile.getCity(),
                profile.getState(),
                profile.getPostalCode(),
                profile.getCountry(),
                profile.getGuardianName(),
                profile.getGuardianPhone(),
                profile.getGuardianEmail(),
                profile.getGuardianRelation(),
                profile.getHighestQualification(),
                profile.getInstitution(),
                profile.getNotes());
    }

    /**
     * Copies non-null fields onto the entity. Admin-only fields
     * (admission number, notes) are applied only when {@code adminEdit}.
     */
    public void applyTo(StudentProfile profile, boolean adminEdit) {
        if (adminEdit && admissionNumber != null) {
            profile.setAdmissionNumber(admissionNumber.isBlank() ? null : admissionNumber.trim());
        }
        if (dateOfBirth != null) {
            profile.setDateOfBirth(dateOfBirth);
        }
        if (gender != null) {
            profile.setGender(gender);
        }
        if (address != null) {
            profile.setAddress(address);
        }
        if (city != null) {
            profile.setCity(city);
        }
        if (state != null) {
            profile.setState(state);
        }
        if (postalCode != null) {
            profile.setPostalCode(postalCode);
        }
        if (country != null) {
            profile.setCountry(country);
        }
        if (guardianName != null) {
            profile.setGuardianName(guardianName);
        }
        if (guardianPhone != null) {
            profile.setGuardianPhone(guardianPhone);
        }
        if (guardianEmail != null) {
            profile.setGuardianEmail(guardianEmail);
        }
        if (guardianRelation != null) {
            profile.setGuardianRelation(guardianRelation);
        }
        if (highestQualification != null) {
            profile.setHighestQualification(highestQualification);
        }
        if (institution != null) {
            profile.setInstitution(institution);
        }
        if (adminEdit && notes != null) {
            profile.setNotes(notes);
        }
    }
}
