# Omegle Clone Chat Application

A real-time anonymous chat application built with Django and WebSockets.

## Setup

1. Install dependencies:
   ```
   pip install -r requirements.txt
   ```

2. Run migrations:
   ```
   python manage.py migrate
   ```

3. Collect static files:
   ```
   python manage.py collectstatic --noinput
   ```

4. Start server:
   ```
   python manage.py runserver 127.0.0.1:8000
   ```

5. Open browser: http://localhost:8000/

## Features

- Real-time anonymous chat
- Random user matching
- WebSocket based messaging
- Disconnect and find new user
