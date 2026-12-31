package com.internyay.controller;

import com.internyay.dto.ContactMessageDto;
import com.internyay.dto.ContactReplyRequest;
import com.internyay.dto.ContactStatusRequest;
import com.internyay.service.ContactService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/contact-messages")
@RequiredArgsConstructor
public class AdminContactController {

    private final ContactService contactService;
    private final AuthHelper auth;

    @GetMapping
    public List<ContactMessageDto> list(@RequestParam(required = false) String status) {
        return contactService.list(status);
    }

    @GetMapping("/attachments/{id}")
    public ResponseEntity<InputStreamResource> attachment(@PathVariable Long id) {
        return ContactController.serve(contactService.openAttachment(id, null));
    }

    @PutMapping("/{id}/status")
    public ContactMessageDto setStatus(@PathVariable Long id, @Valid @RequestBody ContactStatusRequest body) {
        return contactService.setStatus(id, body.status);
    }

    @PostMapping("/{id}/replies")
    public ContactMessageDto reply(@PathVariable Long id, @Valid @RequestBody ContactReplyRequest body) {
        return contactService.reply(id, auth.currentAccount().getName(), body.body, body.channel);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        contactService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
