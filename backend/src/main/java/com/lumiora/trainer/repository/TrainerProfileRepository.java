package com.lumiora.trainer.repository;

import com.lumiora.trainer.entity.TrainerProfile;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TrainerProfileRepository extends JpaRepository<TrainerProfile, Long> {

    Optional<TrainerProfile> findByUser_Id(Long userId);

    List<TrainerProfile> findAllByUser_IdIn(Collection<Long> userIds);
}
