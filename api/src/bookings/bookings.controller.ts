import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

interface AuthRequest {
  user: { id: number; email: string; role: Role };
}

// Every route needs a login; routes with @Roles() also need that role
@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  @Get('spaces')
  listSpaces() {
    return this.service.listSpaces();
  }

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateBookingDto) {
    return this.service.create(req.user.id, dto);
  }

  @Get('mine')
  findMine(@Req() req: AuthRequest) {
    return this.service.findMine(req.user.id);
  }

  @Get()
  @Roles(Role.LIBRARIAN)
  findAll(
    @Query('spaceId', new ParseIntPipe({ optional: true })) spaceId?: number,
    @Query('status') status?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit = 20,
  ) {
    return this.service.findAll(spaceId, status, Math.max(page, 1), Math.min(Math.max(limit, 1), 100));
  }

  @Patch(':id/cancel')
  cancel(@Param('id', ParseIntPipe) id: number, @Req() req: AuthRequest) {
    return this.service.cancel(id, req.user);
  }
}