import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { type InvalidOAuthClientError, OAuthClient } from '../../domain/oauth-client.js';
import type { RegisterOAuthClientInput, RegisteredOAuthClient } from '../dto/mcp-dto.js';
import type { OAuthClientRepository, TokenSecrets } from './mcp-ports.js';

/** Dynamic client registration (RFC 7591): an MCP client registers itself before asking a user for access. */
export class RegisterOAuthClient {
  constructor(
    private readonly clients: OAuthClientRepository,
    private readonly secrets: TokenSecrets,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: RegisterOAuthClientInput): Promise<Either<InvalidOAuthClientError, RegisteredOAuthClient>> {
    const authentication = input.authentication ?? 'none';
    const secret = OAuthClient.needsSecret(authentication) ? this.secrets.generate() : null;
    const registered = OAuthClient.register(
      this.ids.next(),
      { name: input.name, redirectUris: input.redirectUris, authentication },
      secret === null ? null : this.secrets.hash(secret),
      this.clock.now(),
    );
    if (isLeft(registered)) return registered;
    await this.clients.save(registered.value);
    const { id, name, redirectUris, authentication: method, createdAt } = registered.value.snapshot();
    return right({ clientId: id, clientSecret: secret, name, redirectUris, authentication: method, createdAt });
  }
}
