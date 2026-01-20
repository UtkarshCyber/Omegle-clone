from django.db import models

class Chat(models.Model):
    room_id = models.CharField(max_length=255, unique=True)
    user1_id = models.CharField(max_length=255)
    user2_id = models.CharField(max_length=255, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'chat_room'
