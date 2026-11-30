package com.lumiora.dashboard.service;

import com.lumiora.dashboard.dto.DashboardResponse;
import com.lumiora.dashboard.dto.FinanceDashboardResponse;
import com.lumiora.dashboard.dto.RoleDashboardResponse;

public interface DashboardService {

    DashboardResponse overview(Long organizationId);

    FinanceDashboardResponse finance(Long organizationId);

    RoleDashboardResponse me();
}
