package com.internyay.repository;

import com.internyay.entity.NotificationDismissal;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationDismissalRepository extends JpaRepository<NotificationDismissal, Long> {

    boolean existsByUserIdAndNotificationId(Long userId, Long notificationId);

    void deleteByNotificationId(Long notificationId);
}
