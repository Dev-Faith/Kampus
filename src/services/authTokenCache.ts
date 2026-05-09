let accessTokenCache: string | null = null;
let refreshTokenCache: string | null = null;

export const setAuthTokenCache = (tokens: {
  accessToken?: string | null;
  refreshToken?: string | null;
}) => {
  if (tokens.accessToken !== undefined) {
    accessTokenCache = tokens.accessToken;
  }

  if (tokens.refreshToken !== undefined) {
    refreshTokenCache = tokens.refreshToken;
  }
};

export const getAuthAccessTokenCache = () => accessTokenCache;

export const getAuthRefreshTokenCache = () => refreshTokenCache;

export const clearAuthTokenCache = () => {
  accessTokenCache = null;
  refreshTokenCache = null;
};
