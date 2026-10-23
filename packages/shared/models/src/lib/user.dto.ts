import 'reflect-metadata';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Contact, ContactMethod, User, UserRole } from './user.model';

/*
 * Request bodies for the users API, validated with class-validator. They are
 * exported from `@scheduler/models/dto` rather than the main entry point so that
 * the UI, which only needs the types, does not pull in the validation library.
 * Expected to be replaced by schemas (Zod) shared by the UI and the API.
 */

export class ContactDto implements Contact {
  @IsEnum(ContactMethod)
  method!: ContactMethod;

  @IsString()
  @IsNotEmpty()
  value!: string;
}

export class CreateUserDto implements Omit<User, 'id'> {
  @IsString()
  @IsNotEmpty()
  displayName!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContactDto)
  contact!: ContactDto[];

  @IsArray()
  @IsEnum(UserRole, { each: true })
  roles!: UserRole[];
}

/** Every field of {@link CreateUserDto}, each optional. */
export class UpdateUserDto implements Partial<Omit<User, 'id'>> {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  displayName?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContactDto)
  contact?: ContactDto[];

  @IsOptional()
  @IsArray()
  @IsEnum(UserRole, { each: true })
  roles?: UserRole[];
}
