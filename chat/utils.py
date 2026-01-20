def generate_room_id():
    import uuid

    return f"room_{uuid.uuid4()}"


def get_user_display_name(user_id):
    return user_id[:8] + "..."


def is_valid_message(msg):
    return msg and len(msg.strip()) > 0
