package com.lumiora.trainer.dto;

import com.lumiora.trainer.entity.TrainerProfile;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/** Trainer profile fields for requests (null = unchanged) and responses. */
public record TrainerProfileData(

        @Size(max = 150, message = "Specialization must be at most 150 characters")
        String specialization,

        @Size(max = 150, message = "Qualification must be at most 150 characters")
        String qualification,

        @Min(value = 0, message = "Experience cannot be negative")
        @Max(value = 60, message = "Experience must be at most 60 years")
        Integer experienceYears,

        LocalDate joiningDate,

        @Size(max = 1000, message = "Bio must be at most 1000 characters")
        String bio) {

    public static TrainerProfileData from(TrainerProfile profile) {
        if (profile == null) {
            return null;
        }
        return new TrainerProfileData(
                profile.getSpecialization(),
                profile.getQualification(),
                profile.getExperienceYears(),
                profile.getJoiningDate(),
                profile.getBio());
    }

    public void applyTo(TrainerProfile profile, boolean adminEdit) {
        if (specialization != null) {
            profile.setSpecialization(specialization);
        }
        if (qualification != null) {
            profile.setQualification(qualification);
        }
        if (experienceYears != null) {
            profile.setExperienceYears(experienceYears);
        }
        if (adminEdit && joiningDate != null) {
            profile.setJoiningDate(joiningDate);
        }
        if (bio != null) {
            profile.setBio(bio);
        }
    }
}
