import { Global, Module } from '@nestjs/common';
import { PortalCapabilityGuard } from './portal-capability.guard';
import { PortalController } from './portal.controller';
import { PortalPlanner } from './portal-planner';
import { PortalService } from './portal.service';

@Global()
@Module({
    controllers: [PortalController],
    providers: [PortalPlanner, PortalService, PortalCapabilityGuard],
    exports: [PortalService, PortalCapabilityGuard],
})
export class PortalModule {}
