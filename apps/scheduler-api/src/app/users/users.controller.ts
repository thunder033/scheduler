import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { UsersService, userNotFoundMessage } from '@scheduler/api/data';
import { UserRole } from '@scheduler/models';
import type { User, UserChanges, UserDraft } from '@scheduler/models';
import { UserChangesSchema, UserDraftSchema } from '@scheduler/models/schemas';
import { ZodValidationPipe } from '../zod-validation.pipe';

const USERS_ROUTE = 'users';
const ID_PARAM = 'id';
const ID_ROUTE = `:${ID_PARAM}`;
const ROLE_QUERY = 'role';

@Controller(USERS_ROUTE)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  findAll(
    @Query(ROLE_QUERY, new ParseEnumPipe(UserRole, { optional: true }))
    role?: UserRole,
  ): Promise<User[]> {
    return role ? this.users.findByRole(role) : this.users.findAll();
  }

  @Get(ID_ROUTE)
  async findOne(@Param(ID_PARAM, ParseUUIDPipe) id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new NotFoundException(userNotFoundMessage(id));
    }
    return user;
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(UserDraftSchema)) draft: UserDraft,
  ): Promise<User> {
    return this.users.create(draft);
  }

  @Patch(ID_ROUTE)
  update(
    @Param(ID_PARAM, ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UserChangesSchema)) changes: UserChanges,
  ): Promise<User> {
    return this.users.update(id, changes);
  }

  @Delete(ID_ROUTE)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param(ID_PARAM, ParseUUIDPipe) id: string): Promise<void> {
    return this.users.delete(id);
  }
}
