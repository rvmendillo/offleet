import java.util.*;
// EXPECT: compile error
public class E11Capture {
    static void f() { int a = 1; a++; Runnable r = () -> System.out.println(a); }
    public static void main(String[] args) { }
}
