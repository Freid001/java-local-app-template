package io.github.clockworkcastle.quartermaster.web;

import java.util.Comparator;
import java.util.List;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import io.github.clockworkcastle.quartermaster.model.UiSlot;

/** The app's UiSlot beans, by slot (the pages read them as ${slots.in('generalRows')}). */
@Component("slots")
public class UiSlots {

    private final List<UiSlot> all;

    @Autowired
    public UiSlots(ObjectProvider<UiSlot> all) {
        this(all.orderedStream().toList());
    }

    public UiSlots(List<UiSlot> all) {
        this.all = all.stream().sorted(Comparator.comparingInt(UiSlot::order)).toList();
    }

    /** The pieces in a slot, in order. */
    public List<UiSlot> in(String slot) {
        return all.stream().filter(s -> s.slot().equals(slot)).toList();
    }

    /** Whether the app put anything in a slot. */
    public boolean has(String slot) {
        return all.stream().anyMatch(s -> s.slot().equals(slot));
    }
}
