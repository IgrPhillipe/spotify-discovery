import { Request, Response, NextFunction } from 'express';
import SpotifyWebApi from 'spotify-web-api-node';

class UserController {
  async getUser(_req: Request, res: Response, next: NextFunction) {
    try {

      const clientId = process.env.SPOTIFY_CLIENT_ID;
      const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
      const redirect_uri = 'http://localhost:3000/callback';
      const scopes = 'user-read-private user-read-email';

      res.redirect('https://accounts.spotify.com/authorize' +
        '?response_type=code' +
        '&client_id=' + clientId +
        (scopes ? '&scope=' + encodeURIComponent(scopes) : '') +
        '&redirect_uri=' + encodeURIComponent(redirect_uri));
      ).try((_res) => {

    });

      const spotifyApi = new SpotifyWebApi({
        clientId: process.env.SPOTIFY_CLIENT_ID,
        clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
        redirectUri: 'http://localhost:3000/callback',
      });

      spotifyApi.getMe().then((data: any) => {
        console.log(data);
      });

      return next();
    } catch (error) {
      return next(error);
    }
  }
}

export default new UserController();
