import json
import uuid
from channels.generic.websocket import AsyncWebsocketConsumer

# Queue of users waiting to be matched
waiting_users = {}
# Currently active chat rooms
active_rooms = {}


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # Generate unique ID for this user
        self.user_id = str(uuid.uuid4())
        self.room_id = None
        self.partner_id = None

        await self.accept()

        # Send the user their ID
        await self.send(
            text_data=json.dumps(
                {
                    "type": "connection_established",
                    "user_id": self.user_id,
                }
            )
        )

        # Try to find a match
        await self.find_match()

    async def find_match(self):
        global waiting_users, active_rooms

        # Remove from queue if already there (shouldn't happen but just in case)
        if self.user_id in waiting_users:
            del waiting_users[self.user_id]

        # Check if there's someone waiting
        if waiting_users:
            other_user_id = list(waiting_users.keys())[0]
            other_channel_name = waiting_users[other_user_id]["channel_name"]
            del waiting_users[other_user_id]

            # Create a room for both users
            self.room_id = f"room_{uuid.uuid4()}"
            self.partner_id = other_user_id

            active_rooms[self.room_id] = {"user1": self.user_id, "user2": other_user_id}

            # Add both to the room group
            await self.channel_layer.group_add(self.room_id, self.channel_name)
            await self.channel_layer.group_add(self.room_id, other_channel_name)

            # Notify both that they're matched
            await self.channel_layer.group_send(
                self.room_id,
                {
                    "type": "user_matched",
                    "room_id": self.room_id,
                    "partner_id": other_user_id,
                    "message": "Matched with a stranger!",
                },
            )
        else:
            # No one waiting, add this user to the queue
            waiting_users[self.user_id] = {
                "channel_name": self.channel_name,
                "user_id": self.user_id,
            }

    async def receive(self, text_data):
        data = json.loads(text_data)
        msg_type = data.get("type")

        if msg_type == "chat_message":
            await self.handle_chat_message(data)
        elif msg_type == "next_user":
            await self.handle_next_user()

    async def handle_chat_message(self, data):
        # Only send if user is in a room
        if not self.room_id:
            return

        message = data.get("message", "").strip()
        if not message:
            return

        # Broadcast to everyone in the room
        await self.channel_layer.group_send(
            self.room_id,
            {
                "type": "chat_message_broadcast",
                "sender_id": self.user_id,
                "message": message,
            },
        )

    async def handle_next_user(self):
        global waiting_users

        # Remove from queue if present
        if self.user_id in waiting_users:
            del waiting_users[self.user_id]

        # Disconnect from current room
        if self.room_id:
            await self.channel_layer.group_send(
                self.room_id,
                {
                    "type": "user_disconnected",
                    "user_id": self.user_id,
                    "message": "Stranger left the chat",
                },
            )

            if self.room_id in active_rooms:
                del active_rooms[self.room_id]

            await self.channel_layer.group_discard(self.room_id, self.channel_name)

        # Reset room info
        self.room_id = None
        self.partner_id = None

        # Find new match
        await self.find_match()

    async def disconnect(self, close_code):
        # Clean up when user disconnects
        if self.user_id in waiting_users:
            del waiting_users[self.user_id]

        if self.room_id:
            await self.channel_layer.group_send(
                self.room_id,
                {
                    "type": "user_disconnected",
                    "user_id": self.user_id,
                    "message": "Stranger left the chat",
                },
            )

            if self.room_id in active_rooms:
                del active_rooms[self.room_id]

            try:
                await self.channel_layer.group_discard(self.room_id, self.channel_name)
            except:
                pass

    async def user_matched(self, event):
        # Set room info for this user
        self.room_id = event["room_id"]
        self.partner_id = event.get("partner_id")

        await self.send(
            text_data=json.dumps(
                {
                    "type": "user_matched",
                    "message": event["message"],
                    "room_id": event["room_id"],
                }
            )
        )

    async def chat_message_broadcast(self, event):
        # Send message to WebSocket
        sender_id = event.get("sender_id")
        message = event.get("message")
        is_own = sender_id == self.user_id

        await self.send(
            text_data=json.dumps(
                {
                    "type": "chat_message",
                    "sender_id": sender_id,
                    "message": message,
                    "is_own_message": is_own,
                }
            )
        )

    async def user_disconnected(self, event):
        # Only notify if it's not us disconnecting
        if event["user_id"] != self.user_id:
            await self.send(
                text_data=json.dumps(
                    {"type": "user_disconnected", "message": event["message"]}
                )
            )
