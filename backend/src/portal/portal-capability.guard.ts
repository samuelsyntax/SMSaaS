import {
    applyDecorators, CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from '../common/types';
import { PortalFeature } from './portal-config';
import { PortalService } from './portal.service';

const capabilityMetadata = 'portal:capability';

@Injectable()
export class PortalCapabilityGuard implements CanActivate {
    constructor(private readonly reflector: Reflector, private readonly portals: PortalService) {}

    async canActivate(context: ExecutionContext) {
        const feature = this.reflector.getAllAndOverride<PortalFeature>(capabilityMetadata, [context.getHandler(), context.getClass()]);
        const { user } = context.switchToHttp().getRequest<{ user: AuthenticatedUser }>();
        if (!feature || !user.schoolId) return true;
        const { configuration } = await this.portals.current(user.schoolId);
        if (!configuration.features[feature]) throw new ForbiddenException('This feature is disabled for your institution.');
        return true;
    }
}

export function RequiresPortalCapability(feature: PortalFeature) {
    return applyDecorators(SetMetadata(capabilityMetadata, feature), UseGuards(PortalCapabilityGuard));
}
